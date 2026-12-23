"use strict";
const form=document.querySelector("form");
const message=form.querySelector(".error");
const submit=form.querySelector("button");
form.addEventListener("submit",async event=>{
  event.preventDefault();
  submit.disabled=true;
  message.textContent="";
  try {
    const response=await fetch("/api/login",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    if(response.ok){
      form.reset();
      if(location.pathname==="/login.html") location.replace("/");
      else location.reload();
      return;
    }
    message.textContent=(await response.json()).error;
    form.elements.password.value="";
    form.elements.password.focus();
  } catch {
    message.textContent="Could not reach GreenCity. Reopen the desktop shortcut and try again.";
  }
  submit.disabled=false;
});
