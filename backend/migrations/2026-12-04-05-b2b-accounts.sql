-- Байгууллагын (B2B) данс: ажилтнууд нэг данснаас захиалж, сарын эцэст нэхэмжлэхээр тооцоо хийнэ.
-- B2B хүснэгтүүд өмнө нь зөвхөн TypeORM synchronize-аар үүсдэг байсан тул байхгүй бол энд үүсгэнэ
-- (нэр, төрөл нь entity-тэй яг ижил — synchronize дахин асаахад зөрчилгүй).
DO $$
BEGIN
  IF to_regclass('public.b2b_companies') IS NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'b2b_companies_paymentterms_enum') THEN
      CREATE TYPE b2b_companies_paymentterms_enum AS ENUM ('prepaid', 'net_15', 'net_30', 'net_60');
    END IF;
    CREATE TABLE b2b_companies (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "name" varchar NOT NULL,
      "registrationNo" varchar UNIQUE,
      "vatNo" varchar,
      "address" varchar,
      "phone" varchar,
      "email" varchar,
      "website" varchar,
      "logoUrl" varchar,
      "creditLimit" numeric(15,2) NOT NULL DEFAULT 0,
      "creditUsed" numeric(15,2) NOT NULL DEFAULT 0,
      "paymentTerms" b2b_companies_paymentterms_enum NOT NULL DEFAULT 'prepaid',
      "discountRate" numeric(5,2) NOT NULL DEFAULT 0,
      "customPricing" jsonb,
      "status" varchar NOT NULL DEFAULT 'active',
      "createdAt" timestamp NOT NULL DEFAULT now(),
      "updatedAt" timestamp NOT NULL DEFAULT now()
    );
  END IF;

  IF to_regclass('public.b2b_members') IS NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'b2b_members_role_enum') THEN
      CREATE TYPE b2b_members_role_enum AS ENUM ('owner', 'manager', 'buyer');
    END IF;
    CREATE TABLE b2b_members (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "companyId" uuid NOT NULL REFERENCES b2b_companies("id"),
      "userId" varchar NOT NULL,
      "role" b2b_members_role_enum NOT NULL DEFAULT 'buyer',
      "monthlyBudget" numeric(15,2),
      "budgetUsed" numeric(15,2) NOT NULL DEFAULT 0,
      "canPlaceOrder" boolean NOT NULL DEFAULT true,
      "requiresApproval" boolean NOT NULL DEFAULT false,
      "createdAt" timestamp NOT NULL DEFAULT now()
    );
  END IF;

  IF to_regclass('public.b2b_approval_flows') IS NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'b2b_approval_flows_status_enum') THEN
      CREATE TYPE b2b_approval_flows_status_enum AS ENUM ('pending', 'approved', 'rejected');
    END IF;
    CREATE TABLE b2b_approval_flows (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "companyId" uuid NOT NULL REFERENCES b2b_companies("id"),
      "orderId" varchar NOT NULL,
      "requestedById" varchar NOT NULL,
      "status" b2b_approval_flows_status_enum NOT NULL DEFAULT 'pending',
      "reviewedById" varchar,
      "reviewNote" text,
      "reviewedAt" timestamp,
      "createdAt" timestamp NOT NULL DEFAULT now()
    );
  END IF;
END $$;

-- Өргөдөл гаргагчийн мэдээлэл (холбоо барих хүн, салбар)
ALTER TABLE b2b_companies ADD COLUMN IF NOT EXISTS "applicant" jsonb;

-- Захиалга аль байгууллагын данснаас хийгдсэн
ALTER TABLE orders ADD COLUMN IF NOT EXISTS b2b_company_id varchar(64);
CREATE INDEX IF NOT EXISTS idx_orders_b2b_company ON orders (b2b_company_id) WHERE b2b_company_id IS NOT NULL;

-- Нэг хэрэглэгч нэг байгууллагын гишүүн (давхардсан мөр байвал индексийг алгасна — ачаалалт унахгүй)
DO $$
BEGIN
  IF NOT EXISTS (SELECT "userId" FROM b2b_members GROUP BY "userId" HAVING count(*) > 1) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_b2b_members_user ON b2b_members ("userId");
  END IF;
END $$;
