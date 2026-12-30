import type { VercelRequest, VercelResponse } from '@vercel/node';
import { pool, requireDatabase, withTransaction } from '../../server/db';
import { requireAdmin } from '../../server/auth';
import { body, fail, methodNotAllowed } from '../../server/http';

interface ProductInput {
  id?: string; name?: string; slug?: string; shortDescription?: string; description?: string;
  categoryId?: string | null; status?: 'draft' | 'active' | 'archived'; featured?: boolean;
  imageUrl?: string; imageAlt?: string; priceMinor?: number; sku?: string; stock?: number;
}

const productSelect = `
  SELECT p.id, p.vendor_id AS "vendorId", p.category_id AS "categoryId", p.name, p.slug,
         p.short_description AS "shortDescription", p.description, p.status, p.featured,
         c.name AS "categoryName",
         (SELECT pi.image_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS "imageUrl",
         (SELECT pi.alt_text FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS "imageAlt",
         COALESCE((SELECT json_agg(json_build_object(
           'id', v.id, 'sku', v.sku, 'name', v.name, 'priceMinor', v.price_minor,
           'compareAtPriceMinor', v.compare_at_price_minor, 'currency', v.currency,
           'availableQuantity', GREATEST(i.quantity_on_hand-i.quantity_reserved,0),
           'quantityOnHand', i.quantity_on_hand, 'quantityReserved', i.quantity_reserved
         )) FROM product_variants v LEFT JOIN inventory i ON i.variant_id=v.id
           WHERE v.product_id=p.id AND v.is_active=TRUE), '[]'::json) AS variants
  FROM products p LEFT JOIN categories c ON c.id=p.category_id`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', req.method === 'GET' && req.query.admin !== '1' ? 's-maxage=60, stale-while-revalidate=300' : 'no-store');
  try {
    requireDatabase();
    if (req.method === 'GET') {
      const isAdmin = req.query.admin === '1';
      if (isAdmin) requireAdmin(req);
      const result = await pool.query(`${productSelect} ${isAdmin ? '' : "WHERE p.status='active'"} ORDER BY p.featured DESC, p.created_at DESC`);
      return res.status(200).json({ products: result.rows });
    }
    if (req.method === 'POST') {
      requireAdmin(req);
      const input = body<ProductInput>(req);
      const name = String(input.name || '').trim();
      const slug = String(input.slug || '').trim().toLowerCase();
      const priceMinor = Number(input.priceMinor);
      const stock = Number(input.stock ?? 0);
      if (!name || !slug || !Number.isSafeInteger(priceMinor) || priceMinor < 100 || !Number.isInteger(stock) || stock < 0 || !['draft','active','archived'].includes(input.status || 'draft')) {
        return res.status(422).json({ error: 'Name, slug, valid price in kobo and non-negative stock are required.' });
      }
      const vendor = await pool.query('SELECT id FROM vendors WHERE is_platform_managed=TRUE AND status=\'approved\' LIMIT 1');
      if (!vendor.rowCount) throw new Error('TruORGANIC platform seller is not configured.');
      const result = await pool.query(`
        WITH new_product AS (
          INSERT INTO products (vendor_id, category_id, name, slug, short_description, description, status, featured, published_at)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,CASE WHEN $7='active' THEN now() ELSE NULL END)
          RETURNING *
        ), new_variant AS (
          INSERT INTO product_variants (product_id, sku, price_minor, currency)
          SELECT id,$9,$10,'NGN' FROM new_product RETURNING *
        ), new_inventory AS (
          INSERT INTO inventory (variant_id, quantity_on_hand) SELECT id,$11 FROM new_variant RETURNING *
        ), new_image AS (
          INSERT INTO product_images (product_id, image_url, alt_text)
          SELECT id,$12,$13 FROM new_product WHERE $12 IS NOT NULL RETURNING *
        )
        SELECT p.id FROM new_product p`,
        [vendor.rows[0].id,input.categoryId || null,name,slug,input.shortDescription || null,input.description || null,input.status || 'draft',Boolean(input.featured),input.sku || null,priceMinor,stock,input.imageUrl || null,input.imageAlt || name]);
      return res.status(201).json({ id: result.rows[0].id });
    }
    if (req.method === 'PATCH') {
      requireAdmin(req);
      const input = body<ProductInput>(req);
      if (!input.id) return res.status(422).json({ error: 'Product ID is required.' });
      if (input.status && !['draft','active','archived'].includes(input.status)) return res.status(422).json({ error:'Invalid product status.' });
      if (input.priceMinor !== undefined && (!Number.isSafeInteger(input.priceMinor) || input.priceMinor < 100)) return res.status(422).json({error:'Product price must be at least ₦1.00.'});
      const result = await pool.query(`
        UPDATE products SET name=COALESCE($2,name), slug=COALESCE($3,slug),
          short_description=COALESCE($4,short_description), description=COALESCE($5,description),
          status=COALESCE($6,status), featured=COALESCE($7,featured), updated_at=now(),
          published_at=CASE WHEN $6='active' AND published_at IS NULL THEN now() ELSE published_at END
        WHERE id=$1 RETURNING id`,
        [input.id,input.name ?? null,input.slug ?? null,input.shortDescription ?? null,input.description ?? null,input.status ?? null,input.featured ?? null]);
      if (!result.rowCount) return res.status(404).json({ error: 'Product not found.' });
      if (input.priceMinor !== undefined || input.sku !== undefined) {
        await pool.query(`UPDATE product_variants SET price_minor=COALESCE($2,price_minor),sku=COALESCE($3,sku),updated_at=now()
          WHERE product_id=$1 AND is_active=TRUE`,[input.id,input.priceMinor ?? null,input.sku ?? null]);
      }
      if (input.stock !== undefined) {
        if (!Number.isInteger(input.stock) || input.stock < 0) return res.status(422).json({error:'Stock must be a non-negative whole number.'});
        await withTransaction(async client => {
          const variant = await client.query('SELECT id FROM product_variants WHERE product_id=$1 AND is_active=TRUE LIMIT 1',[input.id]);
          if (!variant.rowCount) throw new Error('Product variant was not found.');
          const current = await client.query('SELECT quantity_on_hand,quantity_reserved FROM inventory WHERE variant_id=$1 FOR UPDATE',[variant.rows[0].id]);
          if (!current.rowCount) throw new Error('Product inventory was not found.');
          if (input.stock! < Number(current.rows[0].quantity_reserved)) throw new Error('Stock cannot be lower than quantities reserved for pending checkouts.');
          const delta = input.stock! - Number(current.rows[0].quantity_on_hand);
          await client.query('UPDATE inventory SET quantity_on_hand=$2,updated_at=now() WHERE variant_id=$1',[variant.rows[0].id,input.stock]);
          if (delta !== 0) await client.query(`INSERT INTO inventory_movements(variant_id,movement_type,quantity_delta,note) VALUES($1,'adjustment',$2,'Administrator stock update')`,[variant.rows[0].id,delta]);
        });
      }
      if (input.imageUrl !== undefined) {
        await pool.query('DELETE FROM product_images WHERE product_id=$1',[input.id]);
        if (input.imageUrl) await pool.query('INSERT INTO product_images(product_id,image_url,alt_text) VALUES($1,$2,$3)',[input.id,input.imageUrl,input.imageAlt || input.name || 'Product image']);
      }
      return res.status(200).json({ id: result.rows[0].id });
    }
    if (req.method === 'DELETE') {
      requireAdmin(req);
      const id = String(req.query.id || '');
      if (!id) return res.status(422).json({ error: 'Product ID is required.' });
      const result = await pool.query("UPDATE products SET status='archived', updated_at=now() WHERE id=$1 RETURNING id", [id]);
      if (!result.rowCount) return res.status(404).json({ error: 'Product not found.' });
      return res.status(200).json({ archived: true });
    }
    return methodNotAllowed(res, ['GET','POST','PATCH','DELETE']);
  } catch (error) {
    return fail(res, error);
  }
}
