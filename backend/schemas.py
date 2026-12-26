"""Skema Pydantic untuk request dan response API LokaKasir."""

from typing import Literal, Optional
from pydantic import BaseModel, Field

ProductCategory = Literal["Makanan", "Minuman", "Paket", "Snack", "Lainnya"]
PaymentMethod = Literal["tunai", "qris"]
ReportPeriod = Literal["hari-ini", "7-hari", "bulan-ini"]


class LoginRequest(BaseModel):
    phone: str = Field(..., min_length=6, max_length=32)
    pin: str = Field(..., min_length=6, max_length=6, pattern=r"^\d{6}$")


class StoreOut(BaseModel):
    id: str
    name: str
    phone: str
    isOpen: bool


class StoreStatusUpdate(BaseModel):
    isOpen: Optional[bool] = None


class ProductOut(BaseModel):
    id: str
    name: str
    price: int
    stock: int
    category: ProductCategory
    available: bool
    archived: bool = False
    archivedAt: Optional[int] = None
    image: Optional[str] = None


class ProductsListResponse(BaseModel):
    products: list[ProductOut]
    autoPurgedCount: int = 0


class ProductCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    price: int = Field(..., ge=500)
    stock: int = Field(..., ge=0)
    category: ProductCategory
    image: Optional[str] = None


class ProductUpdateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    price: int = Field(..., ge=500)
    stock: int = Field(..., ge=0)
    category: ProductCategory
    available: bool
    image: Optional[str] = None


class StockAdjustRequest(BaseModel):
    delta: int


class CheckoutItemInput(BaseModel):
    productId: str = Field(..., min_length=1)
    qty: int = Field(..., ge=1)


class CheckoutRequest(BaseModel):
    method: PaymentMethod
    cashReceived: Optional[int] = Field(default=None, ge=0)
    items: list[CheckoutItemInput] = Field(..., min_length=1)


class TransactionItemOut(BaseModel):
    productId: Optional[str] = None
    name: str
    price: int
    qty: int
    category: ProductCategory


class TransactionOut(BaseModel):
    id: str
    receiptNo: str
    timeLabel: str
    timestamp: int
    method: PaymentMethod
    total: int
    cashReceived: Optional[int] = None
    change: int = 0
    items: list[TransactionItemOut]
    summaryText: str


class CheckoutResponse(BaseModel):
    transaction: TransactionOut
    products: list[ProductOut]


class TopMenuOut(BaseModel):
    name: str
    sold: int
    category: str
    revenue: int


class ReportOut(BaseModel):
    period: ReportPeriod
    subtitle: str
    totalSales: int
    totalTransactions: int
    averagePerBuyer: int
    tunaiTotal: int
    qrisTotal: int
    tunaiPct: int
    qrisPct: int
    trend: str
    topMenus: list[TopMenuOut]
