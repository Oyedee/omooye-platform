-- CI only (WEB-015): publishes the seeded sample Camry with 8 photos from Cloudinary's public
-- demo account, so the page-weight check measures a realistic details page.
-- Run after `prisma db seed` on a disposable database. Never run it against real data.
INSERT INTO vehicle_images (id, vehicle_id, image_url, public_id, alt_text, sort_order, is_primary)
SELECT gen_random_uuid(), v.id, 'https://res.cloudinary.com/demo/image/upload/' || x.file,
       'ci/' || x.n, v.title, x.n, x.n = 0
FROM vehicles v,
     (VALUES (0, 'car.jpg'), (1, 'cld-sample-3.jpg'), (2, 'samples/ecommerce/car-interior-design.jpg'),
             (3, 'sample.jpg'), (4, 'docs/models.jpg'), (5, 'car.jpg'), (6, 'cld-sample-3.jpg'),
             (7, 'sample.jpg')) AS x(n, file)
WHERE v.stock_number = 'OMO-00001';

UPDATE vehicles SET listing_status = 'PUBLISHED', published_at = now()
WHERE stock_number = 'OMO-00001';
