import { PrismaClient } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";

const db = new PrismaClient();
const demoStaffEmail = "staff@sinar-fajar.test";
const authOptions = { auth: { persistSession: false, autoRefreshToken: false } };

/** Creates or confirms the demo staff account through the Auth admin API, then grants Organization Admin. */
async function seedDemoStaff(organizationId: string) {
  // Placeholder values copied from the setup instructions count as unset.
  const setting = (name: string) => {
    const value = process.env[name];
    return value && !value.startsWith("PASTE_") ? value : undefined;
  };
  const url = setting("SUPABASE_URL"), secret = setting("SUPABASE_SECRET_KEY");
  const publishable = setting("SUPABASE_PUBLISHABLE_KEY"), password = setting("DEMO_STAFF_PASSWORD");
  if (!url || !secret || !publishable || !password) {
    console.log("Skipping the demo staff account: set SUPABASE_SECRET_KEY and DEMO_STAFF_PASSWORD to create it.");
    return;
  }
  const credentials = { email: demoStaffEmail, password };
  const created = await createClient(url, secret, authOptions).auth.admin
    .createUser({ ...credentials, email_confirm: true });
  if (created.error && created.error.code !== "email_exists" && created.error.code !== "user_already_exists") {
    console.error("Demo staff creation failed:", created.error.code ?? "auth_unavailable");
    throw created.error;
  }
  const login = await createClient(url, publishable, authOptions).auth.signInWithPassword(credentials);
  if (login.error || !login.data.user) {
    console.error("Demo staff login failed:", login.error?.code ?? "missing_user");
    throw new Error("Could not verify the demo staff identity");
  }
  const userId = login.data.user.id;
  await db.$transaction([
    db.userProfile.createMany({ data: { id: userId }, skipDuplicates: true }),
    db.membership.createMany({
      data: { organizationId, userId, role: "ORG_ADMIN" },
      skipDuplicates: true,
    }),
  ]);
  console.log(`Demo staff account ready: ${demoStaffEmail}`);
}

async function seed() {
  if (process.env.APP_ENV !== "development")
    throw new Error("Synthetic seed requires APP_ENV=development");
  const org = await db.organization.upsert({
    where: { slug: "sinar-fajar" },
    create: { slug: "sinar-fajar", name: "Sinar Fajar", accent: "#861E2C" },
    update: {},
  });
  const organizationId = org.id;
  const storeKey = { organizationId, code: "PURI" };
  const store = await db.store.upsert({
    where: { organizationId_code: storeKey },
    create: { ...storeKey, name: "Puri Mall" },
    update: {},
  });
  const samples = [
    {
      brand: "Arunika Studio",
      sku: "DEMO-A01",
      name: "Aurora Pendant",
      category: "necklace",
      goldColor: "yellow",
      price: "3500000.00",
    },
    {
      brand: "Embun Atelier",
      sku: "DEMO-E01",
      name: "Dew Band",
      category: "ring",
      goldColor: "white",
      price: "4250000.00",
    },
    {
      brand: "Arunika Studio",
      sku: "DEMO-A02",
      name: "Demo Rose Hoops",
      category: "earring",
      goldColor: "rose",
      price: "2750000.00",
    },
    {
      brand: "Embun Atelier",
      sku: "DEMO-E02",
      name: "Demo Gold Chain Bracelet",
      category: "bracelet",
      goldColor: "yellow",
      price: "3100000.00",
    },
  ];
  for (const sample of samples) {
    const brandKey = { organizationId, name: sample.brand };
    const brand = await db.brand.upsert({
      where: { organizationId_name: brandKey },
      create: brandKey,
      update: {},
    });
    const productKey = { organizationId, sku: sample.sku };
    const product = await db.product.upsert({
      where: { organizationId_sku: productKey },
      create: {
        ...productKey,
        brandId: brand.id,
        name: sample.name,
        category: sample.category,
        goldColor: sample.goldColor,
        purity: "18K",
      },
      update: {},
    });
    const stockKey = {
      organizationId,
      storeId: store.id,
      productId: product.id,
    };
    await db.inventory.upsert({
      where: { organizationId_storeId_productId: stockKey },
      create: { ...stockKey, onHand: 3, price: sample.price },
      update: {},
    });
  }

  await seedDemoStaff(organizationId);
}
seed()
  .catch(() => {
    console.error(
      "Synthetic seed failed. Check the development configuration, Auth health, and migration status.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
