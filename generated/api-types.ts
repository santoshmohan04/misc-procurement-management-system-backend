/* Auto-generated from openapi.json — do not edit manually */
export interface paths {
  "/api/v1/auth/register": { post: { responses: { 200: unknown } } };
  "/api/v1/auth/login": { post: { responses: { 200: unknown } } };
  "/api/v1/auth/refresh": { post: { responses: { 200: unknown } } };
  "/api/v1/auth/logout": { post: { responses: { 200: unknown } } };
  "/api/v1/auth/logout-all": { post: { responses: { 200: unknown } } };
  "/api/v1/auth/forgot-password": { post: { responses: { 200: unknown } } };
  "/api/v1/auth/reset-password": { post: { responses: { 200: unknown } } };
  "/api/v1/auth/me": { get: { responses: { 200: unknown } } };
  "/api/v1/auth/users/{id}/role": { patch: { responses: { 200: unknown } } };
  "/api/v1/auth/supplier-scope/{supplierId}": { get: { responses: { 200: unknown } } };
  "/api/v1/uploads/presign": { post: { responses: { 200: unknown } } };
  "/api/v1/suppliers": { post: { responses: { 200: unknown } }; get: { responses: { 200: unknown } } };
  "/api/v1/suppliers/{id}": { get: { responses: { 200: unknown } }; put: { responses: { 200: unknown } }; delete: { responses: { 200: unknown } } };
  "/api/v1/products": { post: { responses: { 200: unknown } }; get: { responses: { 200: unknown } } };
  "/api/v1/products/supplier": { get: { responses: { 200: unknown } } };
  "/api/v1/products/{id}": { put: { responses: { 200: unknown } }; delete: { responses: { 200: unknown } } };
  "/api/v1/orders": { post: { responses: { 200: unknown } }; get: { responses: { 200: unknown } } };
  "/api/v1/orders/bulk-update": { post: { responses: { 200: unknown } } };
  "/api/v1/orders/manager": { get: { responses: { 200: unknown } } };
  "/api/v1/orders/supplier": { get: { responses: { 200: unknown } } };
  "/api/v1/orders/{id}": { get: { responses: { 200: unknown } }; put: { responses: { 200: unknown } }; delete: { responses: { 200: unknown } } };
  "/api/v1/orders/{id}/timeline": { get: { responses: { 200: unknown } } };
  "/api/v1/orders/{id}/po-pdf": { get: { responses: { 200: unknown } } };
  "/api/v1/delivery-advices": { post: { responses: { 200: unknown } }; get: { responses: { 200: unknown } } };
  "/api/v1/delivery-advices/manager": { get: { responses: { 200: unknown } } };
  "/api/v1/delivery-advices/supplier": { get: { responses: { 200: unknown } } };
  "/api/v1/delivery-advices/{id}": { put: { responses: { 200: unknown } }; delete: { responses: { 200: unknown } } };
  "/api/v1/payments": { post: { responses: { 200: unknown } }; get: { responses: { 200: unknown } } };
  "/api/v1/payments/manager": { get: { responses: { 200: unknown } } };
  "/api/v1/payments/export.csv": { get: { responses: { 200: unknown } } };
  "/api/v1/payments/{id}": { get: { responses: { 200: unknown } }; put: { responses: { 200: unknown } }; delete: { responses: { 200: unknown } } };
  "/api/v1/dashboard": { get: { responses: { 200: unknown } } };
  "/health": { get: { responses: { 200: unknown } } };
}

export interface components {
  schemas: {
    "RegisterDto": Record<string, unknown>;
    "LoginDto": Record<string, unknown>;
    "RefreshDto": Record<string, unknown>;
    "ForgotPasswordDto": Record<string, unknown>;
    "ResetPasswordDto": Record<string, unknown>;
    "AssignRoleDto": Record<string, unknown>;
    "PresignDto": Record<string, unknown>;
    "CreateSupplierDto": Record<string, unknown>;
    "UpdateSupplierDto": Record<string, unknown>;
    "CreateProductDto": Record<string, unknown>;
    "CreateOrderDto": Record<string, unknown>;
    "BulkUpdateOrdersDto": Record<string, unknown>;
    "CreateDeliveryAdviceDto": Record<string, unknown>;
    "CreatePaymentDto": Record<string, unknown>;
  };
}
