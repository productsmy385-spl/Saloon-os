import { pgTable, pgEnum, uuid, varchar, text, boolean, timestamp, integer, numeric, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";

export const tenantStatus = pgEnum("tenant_status", ["trial","active","past_due","suspended","cancelled"]);
export const memberRole = pgEnum("member_role", ["owner","admin","manager","receptionist","stylist","accountant"]);
export const appointmentStatus = pgEnum("appointment_status", ["requested","confirmed","checked_in","in_service","completed","cancelled","no_show"]);
export const printStatus = pgEnum("print_status", ["queued","claimed","printing","printed","failed","cancelled"]);
export const paymentStatus = pgEnum("payment_status", ["pending","paid","partially_paid","refunded","void"]);

export const plans = pgTable("plans", {
 id: uuid("id").defaultRandom().primaryKey(), code: varchar("code",{length:40}).notNull().unique(),
 name: varchar("name",{length:100}).notNull(), priceMonthly: numeric("price_monthly",{precision:12,scale:2}).notNull().default("0"),
 limits: jsonb("limits").$type<Record<string,number>>().notNull().default({}),
 features: jsonb("features").$type<Record<string,boolean>>().notNull().default({}),
 active: boolean("active").notNull().default(true), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
});
export const tenants = pgTable("tenants", {
 id: uuid("id").defaultRandom().primaryKey(), name: varchar("name",{length:180}).notNull(),
 slug: varchar("slug",{length:63}).notNull().unique(), status: tenantStatus("status").notNull().default("trial"),
 planId: uuid("plan_id").references(()=>plans.id), timezone: varchar("timezone",{length:80}).notNull().default("Asia/Kolkata"),
 currency: varchar("currency",{length:3}).notNull().default("INR"), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow(),
 updatedAt: timestamp("updated_at",{withTimezone:true}).notNull().defaultNow()
});
export const branches = pgTable("branches", {
 id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
 name: varchar("name",{length:150}).notNull(), code: varchar("code",{length:30}).notNull(), address: jsonb("address").$type<Record<string,string>>(),
 phone: varchar("phone",{length:30}), active: boolean("active").notNull().default(true), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[uniqueIndex("branches_tenant_code_uq").on(t.tenantId,t.code),index("branches_tenant_idx").on(t.tenantId)]);
export const users = pgTable("users", {
 id: uuid("id").defaultRandom().primaryKey(), email: varchar("email",{length:320}).notNull().unique(),
 fullName: varchar("full_name",{length:180}).notNull(), passwordHash: text("password_hash"),
 platformAdmin: boolean("platform_admin").notNull().default(false), disabledAt: timestamp("disabled_at",{withTimezone:true}),
 createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
});
export const memberships = pgTable("memberships", {
 id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
 userId: uuid("user_id").notNull().references(()=>users.id), role: memberRole("role").notNull(),
 permissions: jsonb("permissions").$type<string[]>().notNull().default([]), branchIds: jsonb("branch_ids").$type<string[]>().notNull().default([]),
 createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[uniqueIndex("membership_tenant_user_uq").on(t.tenantId,t.userId),index("membership_user_idx").on(t.userId)]);
export const customers = pgTable("customers", {
 id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
 branchId: uuid("branch_id").references(()=>branches.id), fullName: varchar("full_name",{length:180}).notNull(),
 phone: varchar("phone",{length:30}), email: varchar("email",{length:320}), birthday: timestamp("birthday",{withTimezone:true}),
 preferences: jsonb("preferences").$type<Record<string,unknown>>().notNull().default({}),
 allergyNotes: text("allergy_notes"), consentMarketing: boolean("consent_marketing").notNull().default(false),
 consentPhotos: boolean("consent_photos").notNull().default(false), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow(),
 updatedAt: timestamp("updated_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[index("customers_tenant_phone_idx").on(t.tenantId,t.phone),index("customers_tenant_name_idx").on(t.tenantId,t.fullName)]);
export const services = pgTable("services", {
 id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
 name: varchar("name",{length:150}).notNull(), category: varchar("category",{length:100}),
 durationMinutes: integer("duration_minutes").notNull(), price: numeric("price",{precision:12,scale:2}).notNull(),
 active: boolean("active").notNull().default(true), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[index("services_tenant_idx").on(t.tenantId)]);
export const appointments = pgTable("appointments", {
 id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
 branchId: uuid("branch_id").notNull().references(()=>branches.id), customerId: uuid("customer_id").notNull().references(()=>customers.id),
 stylistId: uuid("stylist_id").references(()=>users.id), status: appointmentStatus("status").notNull().default("requested"),
 startsAt: timestamp("starts_at",{withTimezone:true}).notNull(), endsAt: timestamp("ends_at",{withTimezone:true}).notNull(),
 source: varchar("source",{length:30}).notNull().default("frontdesk"), notes: text("notes"),
 createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[index("appointments_tenant_start_idx").on(t.tenantId,t.startsAt),index("appointments_stylist_start_idx").on(t.stylistId,t.startsAt)]);
export const serviceVisits = pgTable("service_visits", {
 id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
 customerId: uuid("customer_id").notNull().references(()=>customers.id), branchId: uuid("branch_id").notNull().references(()=>branches.id),
 stylistId: uuid("stylist_id").references(()=>users.id), appointmentId: uuid("appointment_id").references(()=>appointments.id),
 visitAt: timestamp("visit_at",{withTimezone:true}).notNull().defaultNow(),
 haircutStyle: varchar("haircut_style",{length:180}), hairLength: varchar("hair_length",{length:80}),
 techniqueNotes: text("technique_notes"), colourBrand: varchar("colour_brand",{length:120}),
 colourShade: varchar("colour_shade",{length:120}), colourFormula: text("colour_formula"),
 developer: varchar("developer",{length:80}), processingMinutes: integer("processing_minutes"),
 productsUsed: jsonb("products_used").$type<Array<{name:string;quantity?:string}>>().notNull().default([]),
 customerFeedback: text("customer_feedback"), photoKeys: jsonb("photo_keys").$type<string[]>().notNull().default([]),
 createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[index("visits_customer_history_idx").on(t.tenantId,t.customerId,t.visitAt)]);
export const invoices = pgTable("invoices", {
 id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
 branchId: uuid("branch_id").notNull().references(()=>branches.id), customerId: uuid("customer_id").references(()=>customers.id),
 invoiceNumber: varchar("invoice_number",{length:40}).notNull(), status: paymentStatus("status").notNull().default("pending"),
 subtotal: numeric("subtotal",{precision:12,scale:2}).notNull(), discount: numeric("discount",{precision:12,scale:2}).notNull().default("0"),
 tax: numeric("tax",{precision:12,scale:2}).notNull().default("0"), total: numeric("total",{precision:12,scale:2}).notNull(),
 issuedAt: timestamp("issued_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[uniqueIndex("invoice_tenant_number_uq").on(t.tenantId,t.invoiceNumber),index("invoice_tenant_issued_idx").on(t.tenantId,t.issuedAt)]);
export const printJobs = pgTable("print_jobs", {
 id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").notNull().references(()=>tenants.id),
 branchId: uuid("branch_id").notNull().references(()=>branches.id), idempotencyKey: varchar("idempotency_key",{length:160}).notNull(),
 printerId: varchar("printer_id",{length:180}), templateKey: varchar("template_key",{length:80}).notNull(),
 templateVersion: integer("template_version").notNull().default(1), payload: jsonb("payload").$type<Record<string,unknown>>().notNull(),
 status: printStatus("status").notNull().default("queued"), attempts: integer("attempts").notNull().default(0),
 claimedAt: timestamp("claimed_at",{withTimezone:true}), completedAt: timestamp("completed_at",{withTimezone:true}),
 lastError: text("last_error"), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[uniqueIndex("print_job_tenant_idempotency_uq").on(t.tenantId,t.idempotencyKey),index("print_job_queue_idx").on(t.tenantId,t.branchId,t.status,t.createdAt)]);
export const auditLogs = pgTable("audit_logs", {
 id: uuid("id").defaultRandom().primaryKey(), tenantId: uuid("tenant_id").references(()=>tenants.id),
 actorUserId: uuid("actor_user_id").references(()=>users.id), action: varchar("action",{length:120}).notNull(),
 entityType: varchar("entity_type",{length:100}).notNull(), entityId: varchar("entity_id",{length:100}),
 metadata: jsonb("metadata").$type<Record<string,unknown>>().notNull().default({}),
 ipAddress: varchar("ip_address",{length:64}), createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow()
}, t=>[index("audit_tenant_created_idx").on(t.tenantId,t.createdAt)]);
