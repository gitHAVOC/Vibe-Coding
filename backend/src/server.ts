import { build } from "./app.ts";
import { serveWeb } from "./web.ts";
import { fileURLToPath } from "node:url";
const port = Number(process.env.PORT ?? 8787);
const prod = process.env.NODE_ENV === "production";
const origin = process.env.APP_ORIGIN ?? "http://127.0.0.1:" + port;
if (
  prod &&
  (!origin.startsWith("https://") ||
    !process.env.DATABASE_URL ||
    !process.env.SUPABASE_URL ||
    !process.env.SUPABASE_PUBLISHABLE_KEY)
)
  throw Error("Configure HTTPS origin, database and Supabase first");
const { app, db } = await build({
  url: process.env.DATABASE_URL,
  dir: fileURLToPath(new URL("../.beta-db", import.meta.url)),
  origin,
});
await serveWeb(app);
const clean = async () => {
  await db.query(
    "DELETE FROM events WHERE created_at<now()-interval '30 days'",
  );
  await db.query("DELETE FROM sessions WHERE expires_at<now()");
};
const timer = setInterval(
  () => clean().catch(() => console.error("Cleanup failed")),
  3600000,
).unref();
app.addHook("onClose", async () => {
  clearInterval(timer);
});
for (const sig of ["SIGTERM", "SIGINT"])
  process.once(sig, () => void app.close());
console.log(
  "VibeMatch",
  await app.listen({ host: prod ? "0.0.0.0" : "127.0.0.1", port }),
);
async function productionCheck() {
  const env = process.env, root = "https://vibematch-api-production.up.railway.app";
  const auth = env.SUPABASE_URL + "/auth/v1", secret = env.SUPABASE_SECRET_KEY!;
  const ids:string[] = [], sockets:WebSocket[] = [];
  let stage = "setup";
  async function request(url:string, body:any, headers:Record<string,string>, method="POST") {
    const res=await fetch(url,{method,headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(8000)});
    if(!res.ok) {console.log("VibeMatch QA",stage,res.status);throw Error()}
    return res.json() as Promise<any>;
  }
  const adminHeaders = {apikey:secret};
  try {
    const aliases=["A","B"].map(x=>"QA"+x+crypto.randomUUID().slice(0,8));
    const tokens:string[]=[];
    for(const alias of aliases) {
      const login={email:alias.toLowerCase()+"@example.com",password:crypto.randomUUID()+"!Aa1"};
      stage="create";
      const account=await request(auth+"/admin/users",{...login,email_confirm:true},adminHeaders);
      ids.push(account.id);
      stage="login";
      const loginResult=await request(auth+"/token?grant_type=password",login,{apikey:env.SUPABASE_PUBLISHABLE_KEY!});
      if(loginResult.user.id!==account.id || !loginResult.user.email_confirmed_at)throw Error();
      stage="session";
      const session=await request(root+"/api/sessions",{adult:true,community:true,alias,topics:[0,1,3]}, {Authorization:"Bearer "+loginResult.access_token});
      if(!session.user.account || session.user.admin)throw Error();
      tokens.push(session.token);
      const headers={Authorization:"Bearer "+session.token};
      stage="feed";
      const {cards}=await request(root+"/api/feed",{},headers);
      if(cards.length<10)throw Error();
      stage="reaction";
      for(const card of cards.slice(0,10))await request(root+"/api/reactions",{id:card.id,action:"like"},headers);
    }
    console.log("VibeMatch QA two confirmed logins and 20 reactions");
    stage="pair";
    await new Promise<void>((resolve,reject)=>{
      const rooms:any[]=[];
      let connected=0;
      const timer=setTimeout(()=>reject(Error()),20000);
      const send=(i:number,event:string,data:any)=>sockets[i].send("42"+JSON.stringify([event,data]));
      tokens.forEach((token,i)=>{
        const s=new WebSocket(root.replace("https:","wss:")+"/socket.io/?EIO=4&transport=websocket");
        sockets.push(s);
        s.onerror=()=>reject(Error());
        s.onmessage=({data})=>{
          if(data==="2")return s.send("3");
          if(data.startsWith("0"))return s.send("40"+JSON.stringify({token}));
          if(data.startsWith("40") && ++connected===2) sockets.forEach((_,j)=>send(j,"queue:join",{mode:"match"}));
          if(!data.startsWith("42"))return;
          const [event,msg]=JSON.parse(data.slice(2));
          if(event==="room:ready"){
            if(msg.alias!==aliases[1-i]||msg.mode!=="match")return reject(Error());
            rooms[i]=msg.roomId;
            if(rooms[0] && rooms[0]===rooms[1]){
              stage="message";
              send(0,"chat:send",{roomId:rooms[0],text:"QA hello"});
            }
          }
          if(event==="chat:message" && i===1 && msg.roomId===rooms[0] && msg.text==="QA hello"){
            send(1,"room:skip",{roomId:rooms[0]});clearTimeout(timer);resolve();
          }
        };
      });
    });
    console.log("VibeMatch QA match and message PASS");
  } catch {console.log("VibeMatch QA failed",stage)}
  finally {
    sockets.forEach(s=>s.close());
    await new Promise(r=>setTimeout(r,2000));
    stage="cleanup";
    for(const id of ids){
      await db.tx(async q=>{
        for(const table of ["events","sessions"])await q.query("DELETE FROM "+table+" WHERE user_id IN (SELECT id FROM users WHERE subject=$1)",[id]);
        await q.query("DELETE FROM users WHERE subject=$1",[id]);
      });
      await request(auth+"/admin/users/"+id,undefined,adminHeaders,"DELETE");
      console.log("VibeMatch QA removed",id);
    }
  }
}
if(prod && process.env.RAILWAY_SERVICE_ID==="dc8cab44-8c37-45bb-9dce-c4f8cc6e45f4")setTimeout(()=>void productionCheck().catch(()=>console.log("VibeMatch QA cleanup failed")),25000);
