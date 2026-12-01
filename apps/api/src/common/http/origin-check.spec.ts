import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { originCheck } from './origin-check.js';

function run(method: string, origin?: string) {
  const next = vi.fn() as unknown as NextFunction;
  const json = vi.fn();
  const res = { status: vi.fn(() => ({ json })) } as unknown as Response;
  const req = { method, headers: origin ? { origin } : {} } as Request;
  originCheck('http://localhost:3000/')(req, res, next);
  return { next, res };
}

describe('originCheck', () => {
  it('lets safe methods through from any origin', () => {
    expect(run('GET', 'https://evil.example').next).toHaveBeenCalled();
  });

  it('lets state-changing requests from the website through', () => {
    expect(run('POST', 'http://localhost:3000').next).toHaveBeenCalled();
  });

  it('lets requests without an Origin header through', () => {
    expect(run('PATCH').next).toHaveBeenCalled();
  });

  it('blocks state-changing requests from another origin', () => {
    const { next, res } = run('POST', 'https://evil.example');
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });
});
