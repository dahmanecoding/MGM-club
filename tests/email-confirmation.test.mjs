import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const main = readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
const account = main.slice(main.indexOf("function renderAccount()"),main.indexOf("\nasync function renderMemberDashboard"));
function harness({valid=true, loginError, signupError, resendError, resendThrows=false, url="https://mgmfaenza.com/?app=1#account"}={}) {
  const calls=[], handlers={}, result={textContent:""}, email={value:" member@example.org ",reportValidity:()=>valid};
  const form={elements:{email,password:{value:"very-long-test-password"},name:{value:"Member"}},querySelector:selector=>selector==="#auth-result"?result:submit,addEventListener:(_,fn)=>handlers.submit=fn};
  const submit={disabled:false}, resend={form,disabled:false,addEventListener:(_,fn)=>handlers.resend=fn}, forgot={addEventListener:(_,fn)=>handlers.forgot=fn};
  const globals={main:{innerHTML:""},currentUser:null,renderedView:"",location:{href:url,hash:"#account"},URL,
    document:{querySelector:s=>({"#auth-form":form,"#auth-result":result,"#resend-confirmation":resend,"#forgot":forgot})[s]},
    supabase:{auth:{
      signInWithPassword:async o=>{calls.push(["login",o]);return {error:loginError};},
      signUp:async o=>{calls.push(["signup",o]);return {error:signupError,data:{session:null}};},
      resend:async o=>{calls.push(["resend",o]);if(resendThrows)throw Error("network");return {error:resendError};},
    }}
  };
  runInNewContext(account+"\nrenderAccount();",globals);
  return {calls,result,form,resend,globals,click:()=>handlers.resend({currentTarget:resend}),send:action=>handlers.submit({preventDefault(){},currentTarget:form,submitter:{value:action}})};
}
test("confirmation resend is available independently of login or password",async ()=>{
 const h=harness();h.form.elements.password.value="";
 assert.match(h.globals.main.innerHTML,/id="resend-confirmation"/);
 await h.click();
 assert.equal(h.calls[0][0],"resend");assert.equal(h.calls[0][1].type,"signup");
 assert.equal(h.calls[0][1].email,"member@example.org");
 assert.equal(h.calls[0][1].options.emailRedirectTo,"https://mgmfaenza.com/");
 assert.match(h.result.textContent,/spam/);assert.equal(h.resend.disabled,false);
});
test("unconfirmed login explains next step without bypassing auth",async ()=>{
 const h=harness({loginError:{code:"email_not_confirmed",message:"Email not confirmed"}});await h.send("login");
 assert.match(h.result.textContent,/confermare la tua email/);assert.equal(h.globals.currentUser,null);
});
test("new signup sets an allowed same-origin redirect on either domain",async ()=>{
 for(const origin of ["https://mgmfaenza.com","https://mgm-club.vercel.app"]){
 const h=harness({url:origin+"/#account"});await h.send("signup");
 assert.equal(h.calls[0][1].options.emailRedirectTo,origin+"/");assert.match(h.result.textContent,/spam/);
 assert.equal(h.form.elements.password.value,"");assert.equal(h.globals.currentUser,null);
 }
});
test("invalid email does not trigger a resend",async ()=>{
 const h=harness({valid:false});await h.click();assert.equal(h.calls.length,0);assert.match(h.result.textContent,/valido/);
});
test("rate limit and network failure return actionable feedback and enable retry",async ()=>{
 for(const options of [{resendError:{status:429}},{resendThrows:true}]){
 const h=harness(options);await h.click();assert.equal(h.resend.disabled,false);
 assert.match(h.result.textContent,/riprova|riprovare/i);
 }
});
