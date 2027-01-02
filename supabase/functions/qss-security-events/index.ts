const json=(body:unknown,status=200,origin="*")=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"}});
function decodeClaims(token:string){const part=token.split(".")[1];if(!part)throw new Error("invalid_token");const normalized=part.replace(/-/g,"+").replace(/_/g,"/");return JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length/4)*4,"=")));}
function deviceLabel(ua:string){const os=/Android/i.test(ua)?"Android":/iPhone|iPad|iPod/i.test(ua)?"iOS":/Windows/i.test(ua)?"Windows":/Mac OS|Macintosh/i.test(ua)?"macOS":/Linux/i.test(ua)?"Linux":"Other";const browser=/Edg\//i.test(ua)?"Edge":/Firefox\//i.test(ua)?"Firefox":/Chrome\//i.test(ua)?"Chrome":/Safari\//i.test(ua)?"Safari":"Browser";return os+" • "+browser;}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")||"*";
 if(req.method==="OPTIONS")return new Response("ok",{headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"}});
 if(req.method!=="POST")return json({error:"Method not allowed"},405,origin);
 try{
  const auth=req.headers.get("authorization")||"",match=auth.match(/^Bearer\s+(.+)$/i);
  if(!match)return json({error:"Authentication required"},401,origin);
  const token=match[1],base=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),anonKey=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if(!base||!serviceKey||!anonKey)throw new Error("Server configuration missing");
  const verified=await fetch(base+"/auth/v1/user",{headers:{apikey:anonKey,Authorization:"Bearer "+token}});
  if(!verified.ok)return json({error:"Invalid session"},401,origin);
  const user=await verified.json(),claims=decodeClaims(token);
  if(!user?.id||claims.sub!==user.id||!claims.session_id)return json({error:"Invalid session claims"},401,origin);
  const ua=(req.headers.get("user-agent")||"").slice(0,500);
  const payload={user_id:user.id,session_id:claims.session_id,device_label:deviceLabel(ua),user_agent:ua||null};
  const insert=await fetch(base+"/rest/v1/qss_login_events?on_conflict=user_id%2Csession_id",{
   method:"POST",
   headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json",Prefer:"resolution=ignore-duplicates,return=minimal"},
   body:JSON.stringify(payload)
  });
  if(!insert.ok){const detail=await insert.text();console.error("login event insert failed",insert.status,detail.slice(0,300));return json({error:"Could not save login event"},500,origin);}
  return json({ok:true},200,origin);
 }catch(error){console.error("qss-security-events failed",error instanceof Error?error.message:"unknown");return json({error:"Security event could not be saved"},500,origin);}
});