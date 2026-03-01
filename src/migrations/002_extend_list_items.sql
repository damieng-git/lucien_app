-- Extend list_items for grocery, wishlist, and date-night features
ALTER TABLE list_items ADD COLUMN quantity TEXT;
ALTER TABLE list_items ADD COLUMN aisle TEXT;
ALTER TABLE list_items ADD COLUMN url TEXT;
ALTER TABLE list_items ADD COLUMN price REAL;
ALTER TABLE list_items ADD COLUMN bought_by TEXT REFERENCES users(id);
ALTER TABLE list_items ADD COLUMN rating INTEGER CHECK (rating >= 1 AND rating <= 5);
ALTER TABLE list_items ADD COLUMN done_date TEXT;
