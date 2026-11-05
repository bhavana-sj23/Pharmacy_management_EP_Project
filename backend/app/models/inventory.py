from decimal import Decimal
from sqlalchemy import Column, String, Boolean, Integer, Numeric, Text, Index, ForeignKey
from app.models.base import db, BaseModel

class Category(BaseModel):
    """Product categories shared across the organization catalog."""
    __tablename__ = "categories"

    name = Column(String(100), nullable=False)
    slug = Column(String(100), nullable=False, index=True)
    description = Column(Text, nullable=True)
    is_medicine = Column(Boolean, default=True, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    products = db.relationship(
        "Product",
        backref="category",
        lazy="dynamic",
        primaryjoin="Category.id == Product.category_id",
    )

    def to_dict(self):
        d = super().to_dict()
        d.update({
            "name": self.name,
            "slug": self.slug,
            "description": self.description,
            "is_medicine": self.is_medicine,
            "is_active": self.is_active,
        })
        return d


class Product(BaseModel):
    """
    Master product record supporting both medicine and general goods.
    Medicine items carry schedule, salt/composition, HSN; general items do not require batch/expiry.
    """
    __tablename__ = "products"

    category_id = Column(String(36), ForeignKey("categories.id", ondelete="SET NULL"), nullable=True, index=True)

    # Basic Info
    name = Column(String(255), nullable=False, index=True)
    generic_name = Column(String(255), nullable=True)                 # Salt/INN name for medicines
    composition = Column(Text, nullable=True)                          # Full composition list
    strength = Column(String(100), nullable=True)                      # e.g., "500mg", "10mg/5ml"
    form = Column(String(50), nullable=True)                           # e.g., Tablet, Syrup, Injection
    manufacturer = Column(String(255), nullable=True)
    barcode = Column(String(100), nullable=True, index=True)           # EAN/UPC barcode

    # Classification
    # is_medicine=True: batch + expiry enforced; is_medicine=False: general store item (no batch req)
    is_medicine = Column(Boolean, default=True, nullable=False)
    is_controlled = Column(Boolean, default=False, nullable=False)     # Schedule H/H1/X drug
    # schedule: 'H', 'H1', 'X', or None for general items
    schedule = Column(String(10), nullable=True)

    # GST & HSN
    hsn_code = Column(String(20), nullable=True)                       # Harmonized System Nomenclature
    gst_rate = Column(Numeric(5, 2), default=Decimal("12.00"), nullable=False)  # %, e.g. 12.00
    # includes_gst: if True, MRP is inclusive of GST; False = exclusive (GST added on top)
    includes_gst = Column(Boolean, default=True, nullable=False)

    # Pricing
    mrp = Column(Numeric(12, 2), nullable=True)                        # Max Retail Price per unit
    ptr = Column(Numeric(12, 2), nullable=True)                        # Price to Retailer
    pts = Column(Numeric(12, 2), nullable=True)                        # Price to Stockist
    purchase_rate = Column(Numeric(12, 2), nullable=True)              # Last purchase rate

    # Stock settings
    reorder_level = Column(Integer, default=10, nullable=False)        # Minimum qty before alert
    unit = Column(String(30), default="Nos", nullable=False)           # Unit of measure: Strip, Vial, Kg, etc.

    # Status
    is_active = Column(Boolean, default=True, nullable=False)
    # requires_prescription: True means pharmacist must verify Rx before billing
    requires_prescription = Column(Boolean, default=False, nullable=False)

    batches = db.relationship(
        "Batch",
        backref="product",
        lazy="dynamic",
        primaryjoin="Product.id == Batch.product_id",
        cascade="all, delete-orphan",
    )
    barcodes = db.relationship(
        "ProductBarcode",
        backref="product",
        lazy="joined",
        primaryjoin="Product.id == ProductBarcode.product_id",
        cascade="all, delete-orphan",
    )
    stock_movements = db.relationship(
        "StockMovement",
        backref="product",
        lazy="dynamic",
        primaryjoin="Product.id == StockMovement.product_id",
    )

    __table_args__ = (
        Index("ix_products_name_trgm", "name"),  # pg_trgm will be applied via migration
        Index("ix_products_org_active", "organization_id", "is_active"),
    )

    def to_dict(self, include_stock=False):
        d = super().to_dict()
        d.update({
            "category_id": self.category_id,
            "name": self.name,
            "generic_name": self.generic_name,
            "composition": self.composition,
            "strength": self.strength,
            "form": self.form,
            "manufacturer": self.manufacturer,
            "barcode": self.barcode,
            "is_medicine": self.is_medicine,
            "is_controlled": self.is_controlled,
            "schedule": self.schedule,
            "hsn_code": self.hsn_code,
            "gst_rate": str(self.gst_rate) if self.gst_rate is not None else "0.00",
            "includes_gst": self.includes_gst,
            "mrp": str(self.mrp) if self.mrp is not None else None,
            "ptr": str(self.ptr) if self.ptr is not None else None,
            "pts": str(self.pts) if self.pts is not None else None,
            "purchase_rate": str(self.purchase_rate) if self.purchase_rate is not None else None,
            "reorder_level": self.reorder_level,
            "unit": self.unit,
            "is_active": self.is_active,
            "requires_prescription": self.requires_prescription,
            "category": self.category.to_dict() if self.category else None,
            "barcodes": [b.to_dict() for b in self.barcodes],
        })
        return d


class ProductBarcode(db.Model):
    """Multiple barcodes per product (different pack sizes share a product record)."""
    __tablename__ = "product_barcodes"

    id = Column(String(36), primary_key=True)
    product_id = Column(String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    barcode = Column(String(100), nullable=False, unique=True, index=True)
    label = Column(String(100), nullable=True)  # e.g., "Strip of 10", "Bottle 100ml"

    def to_dict(self):
        return {
            "id": self.id,
            "product_id": self.product_id,
            "barcode": self.barcode,
            "label": self.label,
        }

