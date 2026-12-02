import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EnquiryForm } from './enquiry-form';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);
afterEach(() => fetchMock.mockReset());

const vehicle = {
  id: '6f1c1c1e-1111-4111-8111-111111111111',
  title: '2022 Toyota Camry',
  stockNumber: 'OMO-00001',
};

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/Full name/), 'Ada Okafor');
  await user.type(screen.getByLabelText(/Phone number/), '0803 123 4567');
  await user.selectOptions(screen.getByLabelText(/What is it about/), 'PRICE');
  await user.type(screen.getByLabelText(/Your message/), 'Is the price negotiable?');
}

describe('EnquiryForm (ENQ-011)', () => {
  it('flags empty required fields without calling the API', async () => {
    const user = userEvent.setup();
    render(<EnquiryForm vehicle={vehicle} privacyPolicyVersion="2026-12-01" />);
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Please check the highlighted fields.');
    expect(screen.getByText('Enter your full name')).toBeInTheDocument();
    expect(
      screen.getByText('Please accept the privacy policy so we can contact you'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Full name/)).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the enquiry with an Idempotency-Key and shows the reference', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { reference: 'ENQ-00042' } }), {
        status: 201,
      }),
    );
    const user = userEvent.setup();
    render(<EnquiryForm vehicle={vehicle} privacyPolicyVersion="2026-12-01" />);
    await fillRequired(user);
    await user.click(screen.getByLabelText(/I agree/));
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));

    await screen.findByText('ENQ-00042');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://api.test/api/v1/enquiries');
    expect(init.headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({
      fullName: 'Ada Okafor',
      vehicleId: vehicle.id,
      consent: true,
      enquiryType: 'PRICE',
    });
    expect(body.source).toBeUndefined();
  });

  it("shows the API's field errors beside their fields", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          message: 'Validation failed',
          errors: [
            {
              field: 'phone',
              message: 'Enter a phone number, with the country code if it is not Nigerian',
            },
          ],
        }),
        { status: 422 },
      ),
    );
    const user = userEvent.setup();
    render(<EnquiryForm privacyPolicyVersion="2026-12-01" />);
    await fillRequired(user);
    await user.click(screen.getByLabelText(/I agree/));
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));

    await waitFor(() =>
      expect(screen.getByLabelText(/Phone number/)).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(screen.getByText(/with the country code if it is not Nigerian/)).toBeInTheDocument();
  });

  it('says why when the car itself is the problem', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          message: 'Validation failed',
          errors: [{ field: 'vehicleId', message: 'This car is no longer available' }],
        }),
        { status: 422 },
      ),
    );
    const user = userEvent.setup();
    render(<EnquiryForm vehicle={vehicle} privacyPolicyVersion="2026-12-01" />);
    await fillRequired(user);
    await user.click(screen.getByLabelText(/I agree/));
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This car is no longer available');
  });

  it('asks for a preferred date only for inspections, and swap details only when ticked', async () => {
    const user = userEvent.setup();
    render(<EnquiryForm privacyPolicyVersion="2026-12-01" />);
    expect(screen.queryByLabelText('Preferred date')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/What is it about/), 'INSPECTION');
    expect(screen.getByLabelText('Preferred date')).toBeInTheDocument();

    expect(screen.queryByLabelText('Make')).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('I have a car to swap'));
    expect(screen.getByLabelText('Make')).toBeInTheDocument();
  });
});
