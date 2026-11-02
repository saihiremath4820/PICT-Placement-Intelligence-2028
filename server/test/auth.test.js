const test=require("node:test");
const assert=require("node:assert/strict");
const {requireAuth,requireRoles}=require("../src/middleware/auth");

function response(){return {statusCode:200,body:null,status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}};}
test("authentication rejects requests without a session",async()=>{
  const res=response();let advanced=false;
  await requireAuth({cookies:{},get:()=>undefined},res,()=>{advanced=true;});
  assert.equal(res.statusCode,401);assert.equal(advanced,false);
});
test("admin role gate denies students and permits authorised roles",()=>{
  const gate=requireRoles("admin","tpo");
  const denied=response();let advanced=false;gate({user:{role:"student"}},denied,()=>{advanced=true;});
  assert.equal(denied.statusCode,403);assert.equal(advanced,false);
  const allowed=response();gate({user:{role:"tpo"}},allowed,()=>{advanced=true;});
  assert.equal(allowed.statusCode,200);assert.equal(advanced,true);
});
