import { pgTable, pgEnum, uuid, varchar, text, boolean, timestamp, integer, numeric, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";

// Existing domain schema
export const tenantStatus = pgEnum("tenant_status", ["trial","active","past_due","suspended","cancelled"]);
export const memberRole = pgEnum("member_role", ["owner","admin","manager","receptionist","stylist","accountant"]);
export const appointmentStatus = pgEnum("appointment_status", ["requested","confirmed","checked_in","in_service","completed","cancelled","no_show"]);
export const printStatus = pgEnum("print_status", ["queued","claimed","printing","printed","failed","cancelled"]);
export const paymentStatus = pgEnum("payment_status", ["pending","paid","partially_paid","refunded","void"]);
export const plans = pgTable("plans", { id: uuid("id").defaultRandom().primaryKey(), code: varchar("code",{length:40}).notNull().unique(), name: varchar("name",{length:100}).notNull(), description: text("description"), priceMonthly: numeric("price_monthly",{precision:12,scale:2}).notNull().default("0"), priceYearly: numeric("price_yearly",{precision:12,scale:2}).notNull().default("0"), limits: jsonb("limits").$type<Record<string,number>>().notNull().default({}), features: jsonb("features").$type<Record<string,boolean>>().notNull().default({}), active: boolean("active").notNull().default(true), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow() });
export const tenants = pgTable("tenants", { id: uuid("id").defaultRandom().primaryKey(), name: varchar("name",{length:180}).notNull(), slug: varchar("slug",{length:63}).notNull().unique(), status: tenantStatus("status").notNull().default("trial"), planId: uuid("plan_id").references(()=>plans.id), trialEndsAt: timestamp("trial_ends_at",{withTimezone:true}), subscriptionStartedAt: timestamp("subscription_started_at",{withTimezone:true}), currentPeriodEnd: timestamp("current_period_end",{withTimezone:true}), cancelledAt: timestamp("cancelled_at",{withTimezone:true}), timezone: varchar("timezone",{length:80}).notNull().default("Asia/Kolkata"), currency: varchar("currency",{length:3}).notNull().default("INR"), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow(), updatedAt: timestamp("updated_at",{withTimezone:true}).notNull().defaultNow() });
export const branches = pgTable("branches", { id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id), name: varchar("name",{length:150}).notNull(), code: varchar("code",{length:30}).notNull(), address: jsonb("address").$type<Record<string,string>>(), phone: varchar("phone",{length:30}), active: boolean("active").notNull().default(true), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow() }, t=>[uniqueIndex("branches_tenant_code_uq").on(t.tenantId,t.code),index("branches_tenant_idx").on(t.tenantId)]);
export const users = pgTable("users", { id: uuid("id").defaultRandom().primaryKey(), email: varchar("email",{length:320}).notNull().unique(), fullName: varchar("full_name",{length:180}).notNull(), passwordHash: text("password_hash"), platformAdmin: boolean("platform_admin").notNull().default(false), disabledAt: timestamp("disabled_at",{withTimezone:true}), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow() });
export const memberships = pgTable("memberships", { id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id), userId: uuid("user_id").notNull().references(()=>users.id), role: memberRole("role").notNull(), permissions: jsonb("permissions").$type<string[]>().notNull().default([]), branchIds: jsonb("branch_ids").$type<string[]>().notNull().default([]), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow() }, t=>[uniqueIndex("membership_tenant_user_uq").on(t.tenantId,t.userId),index("membership_user_idx").on(t.userId)]);
export const customers = pgTable("customers", { id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id), branchId: uuid("branch_id").references(()=>branches.id), fullName: varchar("full_name",{length:180}).notNull(), phone: varchar("phone",{length:30}), email: varchar("email",{length:320}), birthday: timestamp("birthday",{withTimezone:true}), preferences: jsonb("preferences").$type<Record<string,unknown>>().notNull().default({}), allergyNotes: text("allergy_notes"), consentMarketing: boolean("consent_marketing").notNull().default(false), consentPhotos: boolean("consent_photos").notNull().default(false), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow(), updatedAt: timestamp("updated_at",{withTimezone:true}).notNull().defaultNow() }, t=>[index("customers_tenant_phone_idx").on(t.tenantId,t.phone),index("customers_tenant_name_idx").on(t.tenantId,t.fullName)]);
export const services = pgTable("services", { id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id), name: varchar("name",{length:150}).notNull(), category: varchar("category",{length:100}), durationMinutes: integer("duration_minutes").notNull(), price: numeric("price",{precision:12,scale:2}).notNull(), active: boolean("active").notNull().default(true), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow() }, t=>[index("services_tenant_idx").on(t.tenantId)]);
export const appointments = pgTable("appointments", { id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id), branchId: uuid("branch_id").notNull().references(()=>branches.id), customerId: uuid("customer_id").notNull().references(()=>customers.id), serviceId: uuid("service_id").references(()=>services.id), stylistId: uuid("stylist_id").references(()=>users.id), status: appointmentStatus("status").notNull().default("requested"), startsAt: timestamp("starts_at",{withTimezone:true}).notNull(), endsAt: timestamp("ends_at",{withTimezone:true}).notNull(), source: varchar("source",{length:30}).notNull().default("frontdesk"), notes: text("notes"), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow() }, t=>[index("appointments_tenant_start_idx").on(t.tenantId,t.startsAt),index("appointments_stylist_start_idx").on(t.stylistId,t.startsAt)]);
export const serviceVisits = pgTable("service_visits", { id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id), customerId: uuid("customer_id").notNull().references(()=>customers.id), branchId: uuid("branch_id").notNull().references(()=>branches.id), stylistId: uuid("stylist_id").references(()=>users.id), appointmentId: uuid("appointment_id").references(()=>appointments.id), visitAt: timestamp("visit_at",{withTimezone:true}).notNull().defaultNow(), haircutStyle: varchar("haircut_style",{length:180}), hairLength: varchar("hair_length",{length:80}), techniqueNotes: text("technique_notes"), colourBrand: varchar("colour_brand",{length:120}), colourShade: varchar("colour_shade",{length:120}), colourFormula: text("colour_formula"), developer: varchar("developer",{length:80}), processingMinutes: integer("processing_minutes"), productsUsed: jsonb("products_used").$type<Array<{name:string;quantity?:string}>>().notNull().default([]), customerFeedback: text("customer_feedback"), photoKeys: jsonb("photo_keys").$type<string[]>().notNull().default([]), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow() }, t=>[index("visits_customer_history_idx").on(t.tenantId,t.customerId,t.visitAt)]);
export const invoices = pgTable("invoices", { id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id), branchId: uuid("branch_id").notNull().references(()=>branches.id), customerId: uuid("customer_id").references(()=>customers.id), invoiceNumber: varchar("invoice_number",{length:40}).notNull(), idempotencyKey: varchar("idempotency_key",{length:160}), status: paymentStatus("status").notNull().default("pending"), subtotal: numeric("subtotal",{precision:12,scale:2}).notNull(), discount: numeric("discount",{precision:12,scale:2}).notNull().default("0"), tax: numeric("tax",{precision:12,scale:2}).notNull().default("0"), tip: numeric("tip",{precision:12,scale:2}).notNull().default("0"), total: numeric("total",{precision:12,scale:2}).notNull(), issuedAt: timestamp("issued_at",{withTimezone:true}).notNull().defaultNow() }, t=>[uniqueIndex("invoice_tenant_number_uq").on(t.tenantId,t.invoiceNumber),index("invoice_tenant_issued_idx").on(t.tenantId,t.issuedAt),uniqueIndex("invoice_tenant_idempotency_uq").on(t.tenantId,t.idempotencyKey)]);
export const invoiceItems = pgTable("invoice_items", { id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id), invoiceId: uuid("invoice_id").notNull().references(()=>invoices.id,{onDelete:"cascade"}), serviceId: uuid("service_id").references(()=>services.id), itemName: varchar("item_name",{length:180}).notNull(), quantity: integer("quantity").notNull(), unitPrice: numeric("unit_price",{precision:12,scale:2}).notNull(), discount: numeric("discount",{precision:12,scale:2}).notNull().default("0"), tax: numeric("tax",{precision:12,scale:2}).notNull().default("0"), lineTotal: numeric("line_total",{precision:12,scale:2}).notNull(), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow() }, t=>[index("invoice_items_invoice_idx").on(t.tenantId,t.invoiceId)]);
export const payments = pgTable("payments", { id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id), invoiceId: uuid("invoice_id").notNull().references(()=>invoices.id,{onDelete:"cascade"}), idempotencyKey: varchar("idempotency_key",{length:160}).notNull(), method: varchar("method",{length:30}).notNull(), amount: numeric("amount",{precision:12,scale:2}).notNull(), reference: varchar("reference",{length:180}), status: varchar("status",{length:20}).notNull().default("completed"), paidAt: timestamp("paid_at",{withTimezone:true}).notNull().defaultNow(), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow() }, t=>[uniqueIndex("payments_tenant_idempotency_uq").on(t.tenantId,t.idempotencyKey),index("payments_invoice_idx").on(t.tenantId,t.invoiceId)]);
export const printJobs = pgTable("print_jobs", { id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id), branchId: uuid("branch_id").notNull().references(()=>branches.id), idempotencyKey: varchar("idempotency_key",{length:160}).notNull(), printerId: varchar("printer_id",{length:180}), templateKey: varchar("template_key",{length:80}).notNull(), templateVersion: integer("template_version").notNull().default(1), payload: jsonb("payload").$type<Record<string,unknown>>().notNull(), status: printStatus("status").notNull().default("queued"), attempts: integer("attempts").notNull().default(0), claimedAt: timestamp("claimed_at",{withTimezone:true}), completedAt: timestamp("completed_at",{withTimezone:true}), lastError: text("last_error"), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow() }, t=>[uniqueIndex("print_job_tenant_idempotency_uq").on(t.tenantId,t.idempotencyKey),index("print_job_queue_idx").on(t.tenantId,t.branchId,t.status,t.createdAt)]);
export const auditLogs = pgTable("audit_logs", { id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").references(()=>tenants.id), actorUserId: uuid("actor_user_id").references(()=>users.id), action: varchar("action",{length:120}).notNull(), entityType: varchar("entity_type",{length:100}).notNull(), entityId: varchar("entity_id",{length:100}), metadata: jsonb("metadata").$type<Record<string,unknown>>().notNull().default({}), ipAddress: varchar("ip_address",{length:64}), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow() });

export const inventoryProducts = pgTable("inventory_products", { id:uuid("id").defaultRandom().primaryKey(),tenantId:uuid("tenant_id").notNull().references(()=>tenants.id),sku:varchar("sku",{length:60}),name:varchar("name",{length:180}).notNull(),category:varchar("category",{length:100}),unit:varchar("unit",{length:30}).notNull().default("pcs"),costPrice:numeric("cost_price",{precision:12,scale:2}).notNull().default("0"),sellingPrice:numeric("selling_price",{precision:12,scale:2}).notNull().default("0"),reorderLevel:numeric("reorder_level",{precision:12,scale:3}).notNull().default("0"),active:boolean("active").notNull().default(true),createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow(),updatedAt:timestamp("updated_at",{withTimezone:true}).notNull().defaultNow()},t=>[index("inventory_products_tenant_name_idx").on(t.tenantId,t.name),uniqueIndex("inventory_products_tenant_sku_uq").on(t.tenantId,t.sku)]);
export const inventorySuppliers = pgTable("inventory_suppliers",{id:uuid("id").defaultRandom().primaryKey(),tenantId:uuid("tenant_id").notNull().references(()=>tenants.id),name:varchar("name",{length:180}).notNull(),phone:varchar("phone",{length:30}),email:varchar("email",{length:320}),gstin:varchar("gstin",{length:20}),address:text("address"),createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow()},t=>[index("inventory_suppliers_tenant_idx").on(t.tenantId)]);
export const stockBalances = pgTable("stock_balances",{id:uuid("id").defaultRandom().primaryKey(),tenantId:uuid("tenant_id").notNull().references(()=>tenants.id),branchId:uuid("branch_id").notNull().references(()=>branches.id),productId:uuid("product_id").notNull().references(()=>inventoryProducts.id),quantity:numeric("quantity",{precision:12,scale:3}).notNull().default("0"),updatedAt:timestamp("updated_at",{withTimezone:true}).notNull().defaultNow()},t=>[uniqueIndex("stock_balance_branch_product_uq").on(t.tenantId,t.branchId,t.productId)]);
export const stockMovements = pgTable("stock_movements",{id:uuid("id").defaultRandom().primaryKey(),tenantId:uuid("tenant_id").notNull().references(()=>tenants.id),branchId:uuid("branch_id").notNull().references(()=>branches.id),productId:uuid("product_id").notNull().references(()=>inventoryProducts.id),movementType:varchar("movement_type",{length:30}).notNull(),quantity:numeric("quantity",{precision:12,scale:3}).notNull(),unitCost:numeric("unit_cost",{precision:12,scale:2}).notNull().default("0"),reference:varchar("reference",{length:120}),notes:text("notes"),createdBy:uuid("created_by").references(()=>users.id),createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow()},t=>[index("stock_movements_history_idx").on(t.tenantId,t.branchId,t.createdAt)]);
export const purchaseOrders = pgTable("purchase_orders",{id:uuid("id").defaultRandom().primaryKey(),tenantId:uuid("tenant_id").notNull().references(()=>tenants.id),branchId:uuid("branch_id").notNull().references(()=>branches.id),supplierId:uuid("supplier_id").references(()=>inventorySuppliers.id),purchaseNumber:varchar("purchase_number",{length:50}).notNull(),department:varchar("department",{length:100}),reason:text("reason"),status:varchar("status",{length:20}).notNull().default("received"),total:numeric("total",{precision:12,scale:2}).notNull().default("0"),createdBy:uuid("created_by").references(()=>users.id),createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow()},t=>[uniqueIndex("purchase_orders_tenant_number_uq").on(t.tenantId,t.purchaseNumber),index("purchase_orders_tenant_created_idx").on(t.tenantId,t.createdAt)]);
export const purchaseItems = pgTable("purchase_items",{id:uuid("id").defaultRandom().primaryKey(),tenantId:uuid("tenant_id").notNull().references(()=>tenants.id),purchaseId:uuid("purchase_id").notNull().references(()=>purchaseOrders.id,{onDelete:"cascade"}),productId:uuid("product_id").notNull().references(()=>inventoryProducts.id),quantity:numeric("quantity",{precision:12,scale:3}).notNull(),unitCost:numeric("unit_cost",{precision:12,scale:2}).notNull(),lineTotal:numeric("line_total",{precision:12,scale:2}).notNull()},t=>[index("purchase_items_purchase_idx").on(t.tenantId,t.purchaseId)]);

export const expenses = pgTable("expenses",{id:uuid("id").defaultRandom().primaryKey(),tenantId:uuid("tenant_id").notNull().references(()=>tenants.id),branchId:uuid("branch_id").notNull().references(()=>branches.id),category:varchar("category",{length:100}).notNull(),description:varchar("description",{length:240}),amount:numeric("amount",{precision:12,scale:2}).notNull(),spentAt:timestamp("spent_at",{withTimezone:true}).notNull().defaultNow(),createdBy:uuid("created_by").references(()=>users.id),createdAt:timestamp("created_at",{withTimezone:true}).notNull().defaultNow()},t=>[index("expenses_tenant_date_idx").on(t.tenantId,t.spentAt)]);
export const sessions = pgTable("sessions", { id: uuid("id").defaultRandom().primaryKey(), userId: uuid("user_id").notNull().references(()=>users.id,{onDelete:"cascade"}), tokenHash: varchar("token_hash",{length:64}).notNull().unique(), expiresAt: timestamp("expires_at",{withTimezone:true}).notNull(), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow(), lastSeenAt: timestamp("last_seen_at",{withTimezone:true}).notNull().defaultNow() }, t=>[index("sessions_user_idx").on(t.userId),index("sessions_expiry_idx").on(t.expiresAt)]);

export const appointmentStatusHistory = pgTable("appointment_status_history", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
  appointmentId: uuid("appointment_id").notNull().references(()=>appointments.id,{onDelete:"cascade"}),
  fromStatus: appointmentStatus("from_status"),
  toStatus: appointmentStatus("to_status").notNull(),
  changedBy: uuid("changed_by").references(()=>users.id),
  notes: text("notes"),
  createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[index("appt_status_history_appt_idx").on(t.tenantId,t.appointmentId,t.createdAt)]);

export const refunds = pgTable("refunds", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
  invoiceId: uuid("invoice_id").notNull().references(()=>invoices.id,{onDelete:"cascade"}),
  paymentId: uuid("payment_id").references(()=>payments.id),
  idempotencyKey: varchar("idempotency_key",{length:160}).notNull(),
  amount: numeric("amount",{precision:12,scale:2}).notNull(),
  method: varchar("method",{length:30}).notNull(),
  reason: text("reason"),
  status: varchar("status",{length:20}).notNull().default("completed"),
  refundedBy: uuid("refunded_by").references(()=>users.id),
  refundedAt: timestamp("refunded_at",{withTimezone:true}).notNull().defaultNow(),
  createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[uniqueIndex("refunds_tenant_idempotency_uq").on(t.tenantId,t.idempotencyKey),index("refunds_invoice_idx").on(t.tenantId,t.invoiceId)]);

export const inventoryBatches = pgTable("inventory_batches", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
  branchId: uuid("branch_id").notNull().references(()=>branches.id),
  productId: uuid("product_id").notNull().references(()=>inventoryProducts.id),
  purchaseItemId: uuid("purchase_item_id").references(()=>purchaseItems.id),
  batchNumber: varchar("batch_number",{length:80}).notNull(),
  quantityReceived: numeric("quantity_received",{precision:12,scale:3}).notNull(),
  quantityRemaining: numeric("quantity_remaining",{precision:12,scale:3}).notNull(),
  unitCost: numeric("unit_cost",{precision:12,scale:2}).notNull().default("0"),
  expiresAt: timestamp("expires_at",{withTimezone:true}),
  receivedAt: timestamp("received_at",{withTimezone:true}).notNull().defaultNow(),
  createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[index("inventory_batches_fifo_idx").on(t.tenantId,t.branchId,t.productId,t.receivedAt)]);

export const websiteConfigs = pgTable("website_configs", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().unique().references(()=>tenants.id,{onDelete:"cascade"}),
  published: boolean("published").notNull().default(true),
  tagline: varchar("tagline",{length:160}),
  headline: varchar("headline",{length:180}),
  subheadline: varchar("subheadline",{length:320}),
  aboutText: text("about_text"),
  primaryColor: varchar("primary_color",{length:20}).notNull().default("#d52d6b"),
  accentColor: varchar("accent_color",{length:20}).notNull().default("#311c2b"),
  logoUrl: text("logo_url"),
  coverImageUrl: text("cover_image_url"),
  contactPhone: varchar("contact_phone",{length:40}),
  contactEmail: varchar("contact_email",{length:320}),
  instagramUrl: text("instagram_url"),
  seoTitle: varchar("seo_title",{length:160}),
  seoDescription: varchar("seo_description",{length:320}),
  updatedAt: timestamp("updated_at",{withTimezone:true}).notNull().defaultNow()
});

export const printDevices = pgTable("print_devices", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
  branchId: uuid("branch_id").notNull().references(()=>branches.id),
  name: varchar("name",{length:120}).notNull(),
  printerType: varchar("printer_type",{length:20}).notNull(),
  connectionTarget: varchar("connection_target",{length:240}).notNull(),
  status: varchar("status",{length:20}).notNull().default("offline"),
  lastSeenAt: timestamp("last_seen_at",{withTimezone:true}),
  createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[index("print_devices_branch_idx").on(t.tenantId,t.branchId)]);

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
  userId: uuid("user_id").references(()=>users.id),
  title: varchar("title",{length:160}).notNull(),
  message: text("message").notNull(),
  category: varchar("category",{length:40}).notNull().default("system"),
  readAt: timestamp("read_at",{withTimezone:true}),
  createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[index("notifications_tenant_idx").on(t.tenantId,t.createdAt)]);

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
  planId: uuid("plan_id").notNull().references(()=>plans.id),
  status: tenantStatus("status").notNull().default("trial"),
  currentPeriodStart: timestamp("current_period_start",{withTimezone:true}).notNull().defaultNow(),
  currentPeriodEnd: timestamp("current_period_end",{withTimezone:true}),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  externalRef: varchar("external_ref",{length:160}),
  createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow(),
  updatedAt: timestamp("updated_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[index("subscriptions_tenant_idx").on(t.tenantId,t.createdAt)]);
