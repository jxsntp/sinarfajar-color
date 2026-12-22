import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { identity } from "../support/identity";

const db = new PrismaClient();
test.afterAll(() => db.$disconnect());
test("admin imports a mapped CSV, edits inventory, and uploads a photo without running recommendations",async({page,request})=>{
  const slug = "browser-" + randomUUID();
  const org=await db.organization.create({data:{name:"Catalog fixture",slug}});
  await db.store.create({data:{organizationId:org.id,code:"PURI",name:"Test store"}});
  const admin=await identity(db,org.id);
  await page.goto("/login");
  await page.getByLabel("Organization",{exact:true}).fill(slug);
  await page.getByLabel("Email").fill(admin.email);
  await page.getByLabel("Password").fill(admin.password);
  await page.getByRole("button",{name:"Sign in"}).click();
  await page.getByRole("link",{name:"Administration",exact:true}).click();
  await page.getByRole("link",{name:"Manage product catalog"}).click();
  await page.getByLabel("CSV content").fill("Code,name,brand,category,goldColor,purity,price,onHand\nUI-1,Browser Band,Dawn,ring,white,18K,85000.25,4");
  await page.getByRole("button",{name:"Preview CSV"}).click();
  await page.locator("summary").filter({hasText:"Map columns"}).click();
  await page.getByRole("combobox",{name:"Source column for sku",exact:true}).selectOption("Code");
  await page.getByRole("button",{name:"Preview CSV"}).click();
  await page.getByRole("button",{name:"Import products"}).click();
  await expect(page.getByText("Imported 1 products")).toBeVisible();
  // The product form: pick the product tile, then standard choices.
  await page.getByRole("button",{name:"UI-1 · Browser Band"}).click();
  await expect(page.getByRole("heading",{name:"Edit product UI-1"})).toBeVisible();
  await page.locator("select[name=profile]").selectOption({label:"Bold"});
  await page.locator("select[name=hasStone]").selectOption({label:"None"});
  await page.getByRole("checkbox",{name:"Classic"}).check();
  await page.getByRole("checkbox",{name:"Work"}).check();
  await page.getByLabel("Stock on hand").fill("7");
  await page.getByLabel("Display location").fill("Case 4");
  const bytes=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aKXkAAAAASUVORK5CYII=","base64");
  await page.getByLabel("Upload product photo").setInputFiles({name:"sample.png",mimeType:"image/png",buffer:bytes});
  await expect(page.locator('input[name="photoPath"]')).toHaveValue(/\.png$/);
  await page.getByRole("button",{name:"Save changes"}).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await expect.poll(()=>db.inventory.count({where:{organizationId:org.id,onHand:7,displayLocation:"Case 4"}})).toBe(1);
  expect(await db.product.findFirstOrThrow({where:{organizationId:org.id,sku:"UI-1"}})).toMatchObject({
    profile:"bold", hasStone:false, styleTags:["classic"], occasionTags:["work"], purity:"18k",
  });
  // A new product can be catalogued without a price; it is listed but has no store stock yet.
  await page.getByRole("button",{name:"+ New product"}).click();
  await page.locator("form.product-form input[name=sku]").fill("UI-2");
  await page.locator("form.product-form input[name=name]").fill("Test Earrings");
  await page.locator("form.product-form input[name=brand]").fill("Dawn");
  await page.locator("select[name=category]").selectOption({label:"Earrings"});
  await page.locator("select[name=jewelryType]").selectOption({label:"Stud"});
  await page.locator("select[name=goldColor]").selectOption({label:"Yellow gold"});
  await page.getByRole("button",{name:"Add product"}).click();
  await expect(page.getByText("Product added.")).toBeVisible();
  const draft = await db.product.findFirstOrThrow({where:{organizationId:org.id,sku:"UI-2"},include:{stock:true}});
  expect(draft).toMatchObject({category:"earring",jewelryType:"stud",goldColor:"yellow",purity:null});
  expect(draft.stock).toHaveLength(0);
  const photo = await db.productImage.findFirstOrThrow({where:{organizationId:org.id}});
  const image=await request.get(process.env.SUPABASE_URL+"/storage/v1/object/public/product-photos/"+photo.storagePath);
  expect(image.ok()).toBeTruthy();expect(await image.body()).toEqual(bytes);
  expect(await db.recommendationRun.count({where:{organizationId:org.id}})).toBe(0);
});
