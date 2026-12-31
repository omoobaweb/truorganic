-- Optional TruORGANIC catalogue demonstration seed.
-- Apply schema.sql first. This file is for development/staging only.
-- Demo products use fictional prices and stock and are blocked from checkout in the storefront.
-- Real TruORGANIC listings are created as drafts until stock is confirmed.

BEGIN;

INSERT INTO categories (name,slug,description,sort_order)
VALUES
 ('Crop Nutrition & Soil Health','crop-nutrition-soil-health','Soil conditioners, fertilisers and plant nutrition.',1),
 ('Crop Protection','crop-protection','Plant protection and crop health products.',2),
 ('Growing & Seedling Care','growing-seedling-care','Products for seedling establishment and plant growth.',3)
ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description;

-- Confirmed TruORGANIC products: prices are supplied, but inventory remains zero/draft
-- until the organisation confirms stock quantities and final product details.
INSERT INTO products (vendor_id,category_id,sku,slug,name,description,price_kobo,stock_quantity,status,metadata)
SELECT v.id,c.id,x.sku,x.slug,x.name,x.description,x.price_kobo,0,'draft',x.metadata::jsonb
FROM vendors v
CROSS JOIN (VALUES
 ('TO-FERT-001','truorganic-fertilizer','TruORGANIC Fertilizer','Organically formulated fertilizer supplying nitrogen, potassium, phosphorus and trace elements required for crop growth and development.',150000,'crop-nutrition-soil-health','{"is_demo":false,"stock_confirmation_required":true}'),
 ('TO-FUNG-001','truorganic-fungicide','TruORGANIC Fungicide','Helps prevent fungal attacks on crops, supporting crop health and farmers’ productivity.',150000,'crop-protection','{"is_demo":false,"stock_confirmation_required":true}'),
 ('TO-GVS-001','truorganic-green-vegetable-solution','TruORGANIC Green Vegetable Solution','Liquid solution for green vegetable production. Confirm the final product description, price and stock with TruORGANIC before publishing.',0,'crop-nutrition-soil-health','{"is_demo":false,"price_confirmation_required":true,"stock_confirmation_required":true}')
) AS x(sku,slug,name,description,price_kobo,category_slug,metadata)
JOIN categories c ON c.slug=x.category_slug
WHERE v.slug='truorganic'
ON CONFLICT (slug) DO UPDATE SET
 name=EXCLUDED.name,description=EXCLUDED.description,price_kobo=EXCLUDED.price_kobo,
 status='draft',metadata=EXCLUDED.metadata,updated_at=now();

-- Ten illustrative products. Prices and quantities below are fictional demo values.
INSERT INTO products (vendor_id,category_id,sku,slug,name,description,price_kobo,stock_quantity,status,metadata,is_featured)
SELECT v.id,c.id,x.sku,x.slug,x.name,x.description,x.price_kobo,x.stock_quantity,'published',
 jsonb_build_object('is_demo',true,'demo_notice','Illustrative product, price and stock only. Not available for purchase.'),false
FROM vendors v
CROSS JOIN (VALUES
 ('DEMO-001','demo-organic-compost-blend','Organic Compost Blend','DEMO LISTING — Illustrative compost blend for improving soil structure and supporting nutrient-rich growing beds.',280000,24,'crop-nutrition-soil-health','https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=85'),
 ('DEMO-002','demo-neem-crop-protection-spray','Neem-Based Crop Protection Spray','DEMO LISTING — Illustrative botanical crop-protection spray concept for demonstration purposes.',350000,18,'crop-protection','https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&w=900&q=85'),
 ('DEMO-003','demo-liquid-soil-conditioner','Liquid Soil Conditioner','DEMO LISTING — Illustrative liquid soil conditioner concept for demonstration purposes.',250000,20,'crop-nutrition-soil-health','https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85'),
 ('DEMO-004','demo-bio-fungicide-concentrate','Bio-Fungicide Concentrate','DEMO LISTING — Illustrative biological crop-health product concept. Not a verified or approved formulation.',420000,15,'crop-protection','https://images.unsplash.com/photo-1560493676-04071c5f467b?auto=format&fit=crop&w=900&q=85'),
 ('DEMO-005','demo-organic-foliar-feed','Organic Foliar Feed','DEMO LISTING — Illustrative foliar plant nutrition product concept for catalogue preview.',300000,22,'crop-nutrition-soil-health','https://images.unsplash.com/photo-1597362925123-77861d3fbac7?auto=format&fit=crop&w=900&q=85'),
 ('DEMO-006','demo-vermicompost','Vermicompost','DEMO LISTING — Illustrative organic soil amendment concept for demonstration purposes.',220000,30,'crop-nutrition-soil-health','https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=85'),
 ('DEMO-007','demo-poultry-manure-compost','Poultry Manure Compost','DEMO LISTING — Illustrative compost product concept. Composition and nutrient values are not verified.',200000,26,'crop-nutrition-soil-health','https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=900&q=85'),
 ('DEMO-008','demo-natural-pest-repellent','Natural Pest Repellent','DEMO LISTING — Illustrative plant-based pest-repellent concept; efficacy and formulation are not verified.',270000,16,'crop-protection','https://images.unsplash.com/photo-1471193945509-9ad0617afabf?auto=format&fit=crop&w=900&q=85'),
 ('DEMO-009','demo-seedling-growth-booster','Seedling Growth Booster','DEMO LISTING — Illustrative seedling-care and growth-support product concept.',240000,28,'growing-seedling-care','https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=900&q=85'),
 ('DEMO-010','demo-soil-enrichment-mix','Soil Enrichment Mix','DEMO LISTING — Illustrative soil enrichment blend concept for demonstration purposes.',320000,19,'crop-nutrition-soil-health','https://images.unsplash.com/photo-1566385101042-1a0aa0c1268c?auto=format&fit=crop&w=900&q=85')
) AS x(sku,slug,name,description,price_kobo,stock_quantity,category_slug,image_url)
JOIN categories c ON c.slug=x.category_slug
WHERE v.slug='truorganic'
ON CONFLICT (slug) DO UPDATE SET
 name=EXCLUDED.name,description=EXCLUDED.description,price_kobo=EXCLUDED.price_kobo,
 stock_quantity=EXCLUDED.stock_quantity,status='published',metadata=EXCLUDED.metadata,updated_at=now();

-- Add/refresh illustrative demo imagery without duplicating image rows.
INSERT INTO product_images (product_id,image_url,alt_text,sort_order)
SELECT p.id,x.image_url,x.name,0
FROM (VALUES
 ('demo-organic-compost-blend','https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=85','Organic compost demonstration product'),
 ('demo-neem-crop-protection-spray','https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&w=900&q=85','Neem crop protection demonstration product'),
 ('demo-liquid-soil-conditioner','https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85','Liquid soil conditioner demonstration product'),
 ('demo-bio-fungicide-concentrate','https://images.unsplash.com/photo-1560493676-04071c5f467b?auto=format&fit=crop&w=900&q=85','Bio-fungicide demonstration product'),
 ('demo-organic-foliar-feed','https://images.unsplash.com/photo-1597362925123-77861d3fbac7?auto=format&fit=crop&w=900&q=85','Organic foliar feed demonstration product'),
 ('demo-vermicompost','https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=85','Vermicompost demonstration product'),
 ('demo-poultry-manure-compost','https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=900&q=85','Poultry manure compost demonstration product'),
 ('demo-natural-pest-repellent','https://images.unsplash.com/photo-1471193945509-9ad0617afabf?auto=format&fit=crop&w=900&q=85','Natural pest repellent demonstration product'),
 ('demo-seedling-growth-booster','https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=900&q=85','Seedling growth booster demonstration product'),
 ('demo-soil-enrichment-mix','https://images.unsplash.com/photo-1566385101042-1a0aa0c1268c?auto=format&fit=crop&w=900&q=85','Soil enrichment demonstration product')
) AS x(slug,image_url,name)
JOIN products p ON p.slug=x.slug
WHERE NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id=p.id AND pi.image_url=x.image_url);


-- Product artwork for the TruORGANIC-owned draft listings.
INSERT INTO product_images (product_id,image_url,alt_text,sort_order)
SELECT p.id,x.image_url,x.alt_text,0
FROM (VALUES
 ('truorganic-fertilizer','/assets/truorganic-fertilizer.svg','TruORGANIC Fertilizer bottle catalogue illustration'),
 ('truorganic-fungicide','/assets/truorganic-fungicide.svg','TruORGANIC Fungicide bottle catalogue illustration'),
 ('truorganic-green-vegetable-solution','/assets/truorganic-green-vegetable-solution.svg','TruORGANIC Green Vegetable Solution bottle catalogue illustration')
) AS x(slug,image_url,alt_text)
JOIN products p ON p.slug=x.slug
WHERE NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id=p.id AND pi.image_url=x.image_url);

COMMIT;
