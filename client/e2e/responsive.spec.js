import { test, expect } from "@playwright/test";

const viewports = [
  { width: 360, height: 800, name: "small-phone" },
  { width: 390, height: 844, name: "phone" },
  { width: 430, height: 932, name: "large-phone" },
  { width: 480, height: 932, name: "wide-phone" },
  { width: 768, height: 1024, name: "small-tablet" },
  { width: 820, height: 1180, name: "tablet" },
  { width: 1024, height: 768, name: "compact-laptop" },
  { width: 1280, height: 800, name: "laptop" },
  { width: 1440, height: 900, name: "desktop" },
  { width: 1600, height: 900, name: "wide-desktop" },
  { width: 1920, height: 1080, name: "large-desktop" }
];
const pages = ["/", "/companies", "/companies/fixture-company", "/drives/fixture-drive", "/selections", "/branches", "/pay", "/eligibility", "/timeline", "/updates", "/recap", "/about", "/feedback", "/correction"];
async function mockAdmin(page,{onPreview,onUpdate,updates=[]}={}){
  await page.route("http://localhost:5000/api/**",async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    if(path.endsWith("/auth/me"))return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({user:{id:"synthetic-admin",fullName:"Synthetic Demo Admin",email:"admin@demo.invalid",role:"admin",collegeId:"PICT-DEMO-LOCAL"}})});
    if(path.endsWith("/admin/imports/preview")&&request.method()==="POST"){
      const body=request.postDataJSON();onPreview?.(body);
      return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({kind:body.kind,total:body.records.length,validCount:body.records.length,errorCount:0,existingCount:0,errors:[],previewRecords:body.records,previewToken:"synthetic-preview-token"})});
    }
    if(path.includes("/admin/updates/")&&request.method()==="PATCH"){const body=request.postDataJSON();onUpdate?.(body);return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({data:{_id:"demo-update",...body}})});}
    if(path.endsWith("/admin/updates"))return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({data:updates})});
    const payload=path.endsWith("/admin/coverage")?{data:{outcomesComplete:false,sourceDescription:""}}:path.endsWith("/admin/roster/summary")?{count:0,branches:[]}:path.endsWith("/admin/coverage")?{data:{outcomesComplete:false}}:{data:[]};
    return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(payload)});
  });
}

for (const viewport of viewports) {
  test.describe(`${viewport.name} ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });
    for (const path of pages) test(`renders ${path} without horizontal overflow`, async ({ page }) => {
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("http://localhost:5000/api/**", route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/auth/me")) return route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
        if (path.endsWith("/public/companies/fixture-company") || path.endsWith("/public/drives/fixture-drive")) return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], total: 0, page: 1, limit: 25, totalPages: 0, dataAvailable: false, message: "No published data in this synthetic UI fixture.", definition: "Synthetic empty-state fixture only; not PICT data.", sections: [], monthly: [], months: [], companies: [], slides: [], filters: { companies: [], types: [], years: [], branches: [], months: [] } }) });
      });
      await page.goto(path);
      await expect(page.locator("main").first()).toBeVisible();
      await expect(page.getByText("PICT Placement Intelligence", { exact: false }).first()).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const safePath = path === "/" ? "home" : path.slice(1).replaceAll("/", "-");
      await page.screenshot({ path: `test-results/screens/${viewport.name}-${safePath}.png`, fullPage: true });
      expect(errors).toEqual([]);
    });
    test("typography and filters remain readable", async ({ page }) => {
      await page.route("http://localhost:5000/api/**", route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/auth/me")) return route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], total: 0, page: 1, totalPages: 0, dataAvailable: false, filters: { roles: [], years: [], branches: [] } }) });
      });
      await page.goto("/companies");
      const heading = page.getByRole("heading", { name: "Companies" });
      const search = page.getByPlaceholder("Search companies");
      const headingSize = await heading.evaluate(node => Number.parseFloat(getComputedStyle(node).fontSize));
      const bodySize = await page.locator(".directory-summary").evaluate(node => Number.parseFloat(getComputedStyle(node).fontSize));
      const searchBox = await search.boundingBox();
      expect(headingSize).toBeGreaterThanOrEqual(viewport.width < 600 ? 30 : viewport.width < 1200 ? 42 : 46);
      expect(bodySize).toBeGreaterThanOrEqual(14);
      expect(searchBox?.width || 0).toBeGreaterThanOrEqual(viewport.width < 600 ? 250 : 180);
      await expect(search).toBeVisible();
    });
    test("admin workspace renders without horizontal overflow",async({page})=>{
      const errors=[];page.on("pageerror",error=>errors.push(error.message));await mockAdmin(page);await page.goto("/admin");
      await expect(page.locator(".admin-page.placement-operations")).toBeVisible();
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
      await page.screenshot({path:`test-results/screens/${viewport.name}-admin.png`,fullPage:true});expect(errors).toEqual([]);
    });
    if(viewport.name==="desktop")test("CSV import preview parses quoted commas before explicit confirmation",async({page})=>{
      let received;await mockAdmin(page,{onPreview:body=>{received=body;}});await page.goto("/admin");await page.getByRole("button",{name:"Imports"}).click();
      await page.locator('input[type="file"]').setInputFiles({name:"synthetic-import.csv",mimeType:"text/csv",buffer:Buffer.from('recordId,studentName,company,driveId,selectionType,note\nDEMO-ROW-1,Synthetic Learner,Demo Labs,DEMO-DRIVE-1,internship,"Synthetic, note, with commas"\n')});
      await page.getByRole("button",{name:/Validate and preview/}).click();await expect.poll(()=>received?.records?.length).toBe(1);
      expect(received.records[0]).toMatchObject({recordId:"DEMO-ROW-1",studentName:"Synthetic Learner",company:"Demo Labs",selectionType:"internship",note:"Synthetic, note, with commas"});
      await expect(page.getByRole("button",{name:/Confirm import/})).toBeDisabled();
    });
    if(viewport.name==="desktop")test("scheduled update requires and saves a local publish time",async({page})=>{
      let saved;await mockAdmin(page,{updates:[{_id:"demo-update",updateId:"DEMO-UPDATE-1",companyName:"Demo Labs",companyId:null,driveId:"DEMO-DRIVE-1",category:"drive_announced",title:"Synthetic update",summary:"Fictional demo content.",occurredAt:"2026-11-02T06:00:00.000Z",scheduledAt:null,status:"draft",sourceReference:"https://demo.invalid/source"}],onUpdate:body=>{saved=body;}});
      await page.goto("/admin");await page.getByRole("button",{name:"Placement updates"}).click();await page.getByRole("button",{name:"Set schedule"}).click();
      await page.getByLabel("Publish at").fill("2026-11-03T10:00");await page.getByRole("button",{name:/Save changes/}).click();await expect.poll(()=>saved?.status).toBe("scheduled");
      expect(saved.scheduledAt).toBe("2026-11-03T04:30:00.000Z");
    });
    if (viewport.width <= 600) test("mobile navigation opens by keyboard and closes after navigation", async ({ page }) => {
      await page.route("http://localhost:5000/api/**", route => {
        const path = new URL(route.request().url()).pathname;
        const missing = path.endsWith("/public/companies/fixture-company") || path.endsWith("/public/drives/fixture-drive");
        return route.fulfill({ status: path.endsWith("/auth/me") ? 401 : missing ? 404 : 200, contentType: "application/json", body: JSON.stringify({ data: [], dataAvailable: false, sections: [], filters: {} }) });
      });
      await page.goto("/");
      const menu = page.getByRole("button", { name: "Open navigation" });
      await menu.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Updates" }).first()).toBeVisible();
      await page.getByRole("link", { name: "Companies", exact: true }).click();
      await expect(page).toHaveURL(/\/companies$/);
      await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeHidden();
      await expect(page.getByRole("button", { name: "Latest placement updates" })).toBeVisible();
      await page.getByRole("button", { name: "Latest placement updates" }).click();
      await expect(page.getByText("No new placement updates yet.")).toBeVisible();
    });
    if (viewport.width >= 1200) test("desktop navigation stays visible and updates control uses published updates", async ({ page }) => {
      await page.route("http://localhost:5000/api/**", route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/auth/me")) return route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
        if (path.endsWith("/public/updates")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ updateId: "FIXTURE-1", companyName: "Fixture Co", title: "Published fixture update", occurredAt: "2026-10-31T12:00:00.000Z" }] }) });
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], dataAvailable: false, sections: [], filters: {} }) });
      });
      await page.goto("/");
      const nav = page.getByRole("navigation", { name: "Primary navigation" });
      await expect(nav).toBeVisible();
      await expect(page.getByRole("button", { name: /navigation/ })).toBeHidden();
      for (const label of ["Overview", "Companies", "Selections", "Branches", "Pay", "Eligibility", "Timeline", "Updates", "Recap", "About"]) await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
      await nav.getByRole("link", { name: "Updates", exact: true }).click();
      await expect(page).toHaveURL(/\/updates$/);
      await expect(nav.getByRole("link", { name: "Updates", exact: true })).toHaveAttribute("aria-current", "page");
      await expect(nav).toBeVisible();
      await page.getByRole("button", { name: "Latest placement updates" }).click();
      await expect(page.getByRole("dialog", { name: "Latest updates" })).toContainText("Published fixture update");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: "Latest updates" })).toBeHidden();
    });
    if (viewport.width === 1440) test("recap CTA is themed and secondary links keep working", async ({ page }) => {
      await page.route("http://localhost:5000/api/**", route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/auth/me")) return route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], dataAvailable: false, sections: [], filters: {} }) });
      });
      await page.goto("/");
      const cta = page.getByRole("link", { name: "Open the recap" });
      const style = await cta.evaluate(node => ({ display: getComputedStyle(node).display, decoration: getComputedStyle(node).textDecorationLine, background: getComputedStyle(node).backgroundColor, color: getComputedStyle(node).color, height: node.getBoundingClientRect().height }));
      expect(style).toMatchObject({ display: "inline-flex", decoration: "none", background: "rgb(216, 236, 112)", color: "rgb(29, 73, 58)" });
      expect(style.height).toBeGreaterThanOrEqual(44);
      await cta.click(); await expect(page).toHaveURL(/\/recap$/);
      await page.goto("/");
      await page.getByRole("link", { name: "Give feedback" }).last().click(); await expect(page).toHaveURL(/\/feedback$/);
      await page.goto("/");
      await page.getByRole("link", { name: "Report a correction" }).last().click(); await expect(page).toHaveURL(/\/correction$/);
    });
    test("company search and sort stay in the URL", async ({ page }) => {
      await page.route("http://localhost:5000/api/**", route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/auth/me")) return route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], total: 0, page: 1, totalPages: 0, filters: { roles: [], years: [], branches: [] } }) });
      });
      await page.goto("/companies");
      await page.getByPlaceholder("Search companies").fill("Fixture Co");
      await expect(page).toHaveURL(/search=Fixture\+Co/);
      await page.getByLabel("Sort").selectOption("internships");
      await expect(page).toHaveURL(/sort=internships/);
    });

    if (viewport.width === 1440) test("About page loads the methodology endpoint", async ({ page }) => {
      let requested = false;
      await page.route("http://localhost:5000/api/**", async route => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith("/auth/me")) return route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
        if (url.pathname.endsWith("/public/methodology")) {
          requested = true;
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              dataAvailable: true,
              sections: [{ title: "Source and verification", text: "Synthetic methodology fixture." }]
            })
          });
        }
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], dataAvailable: false, sections: [], filters: {} }) });
      });
      await page.goto("/about");
      await expect(page.getByRole("heading", { name: "Source and verification" })).toBeVisible();
      expect(requested).toBe(true);
    });
  });
}
