const allowedOrigins = new Set(["https://zxzaeemuddin200-design.github.io", "http://localhost:8000", "http://127.0.0.1:8000"]);
const corsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://zxzaeemuddin200-design.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
});
const json = (body: unknown, status: number, headers: Record<string, string>) => new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const categories = new Set(["bug", "feature", "feedback", "compatibility", "other"]);
const loaders = new Set(["", "fabric", "forge", "neoforge", "quilt", "other"]);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function validate(input: Record<string, unknown>) {
 const errors: Record<string,string> = {}; const value=(k:string)=>typeof input[k]==="string"?(input[k] as string).trim():"";
 const name=value("name"), title=value("title"), description=value("description"), email=value("contact_email"), project=value("project_slug"), category=value("category"), loader=value("loader");
 if(name.length>80) errors.name="Name is too long."; if(!/^[a-z0-9_-]{1,80}$/i.test(project)) errors.project_slug="Choose a valid project.";
 if(!categories.has(category)) errors.category="Choose a valid category."; if(title.length<3||title.length>120) errors.title="Title must be 3–120 characters.";
 if(description.length<10||description.length>5000) errors.description="Details must be 10–5000 characters.";
 if(value("minecraft_version").length>32) errors.minecraft_version="Minecraft version is too long."; if(!loaders.has(loader)) errors.loader="Choose a valid mod loader.";
 if(value("project_version").length>64) errors.project_version="Project version is too long."; if(email.length>254||(email&&!emailPattern.test(email))) errors.contact_email="Enter a valid email address or leave it empty.";
 return {errors,data:{name,project_slug:project,project_title:value("project_title").slice(0,120),category,title,description,minecraft_version:value("minecraft_version"),loader,project_version:value("project_version"),contact_email:email}};
}
async function sha256(v:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,"0")).join("");}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin"),cors=corsHeaders(origin); if(req.method==="OPTIONS") return new Response("ok",{headers:cors}); if(req.method!=="POST") return json({error:"Method not allowed."},405,cors); if(origin&&!allowedOrigins.has(origin)) return json({error:"Origin not allowed."},403,cors);
 try{
  const key=req.headers.get("apikey")||"",keys=JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}"),accepted=Object.values(keys).filter((v):v is string=>typeof v==="string"),legacy=Deno.env.get("SUPABASE_ANON_KEY")||"";
  if(![...accepted,legacy].filter(Boolean).includes(key)) return json({error:"Invalid API key."},401,cors);
  const raw=await req.text(); if(raw.length>20000) return json({error:"Request is too large."},413,cors); const input=JSON.parse(raw); if(!input||typeof input!=="object"||Array.isArray(input)) return json({error:"Invalid request."},400,cors);
  if(typeof input.website==="string"&&input.website.trim()) return json({ok:true},200,cors); if(!Number.isFinite(input.elapsed_ms)||input.elapsed_ms<2500) return json({error:"Please wait a moment and try again."},400,cors);
  const {errors,data}=validate(input); if(Object.keys(errors).length) return json({error:"Please correct the highlighted fields.",errors},400,cors);
  const ts=Deno.env.get("TURNSTILE_SECRET"); if(ts){const token=typeof input.turnstile_token==="string"?input.turnstile_token:""; if(!token) return json({error:"Complete the spam check first."},400,cors); const form=new URLSearchParams({secret:ts,response:token}); const ip=req.headers.get("cf-connecting-ip"); if(ip) form.set("remoteip",ip); const cap=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:form}); if(!(await cap.json()).success) return json({error:"Spam check failed. Please try again."},400,cors);}
  const ip=req.headers.get("cf-connecting-ip")||req.headers.get("x-real-ip")||req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown"; const salt=Deno.env.get("RATE_LIMIT_SALT")||Deno.env.get("SUPABASE_URL")||"zu-feedback"; const hash=await sha256(salt+":"+ip);
  const url=Deno.env.get("SUPABASE_URL")||"",secretKeys=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}"),secret=secretKeys.default||Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||""; if(!url||!secret) throw new Error("Server database credentials are not configured.");
  const headers={apikey:secret,"Content-Type":"application/json"}; const rate=await fetch(url+"/rest/v1/rpc/consume_feedback_rate_limit",{method:"POST",headers,body:JSON.stringify({p_ip_hash:hash})}); if(!rate.ok) throw new Error("Rate-limit check failed."); if(await rate.json()!==true) return json({error:"Too many submissions. Please wait 10 minutes before trying again."},429,cors);
  const insert=await fetch(url+"/rest/v1/feedback",{method:"POST",headers:{...headers,Prefer:"return=minimal"},body:JSON.stringify(data)}); if(!insert.ok){console.error("Feedback insert failed:",insert.status,(await insert.text()).slice(0,300));throw new Error("Could not save feedback.");} return json({ok:true},201,cors);
 }catch(e){console.error("submit-feedback error:",e);return json({error:"Something went wrong while saving your feedback. Please try again later."},500,cors);}
});
