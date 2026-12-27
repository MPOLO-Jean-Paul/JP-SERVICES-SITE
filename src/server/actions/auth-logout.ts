"use server";
import { redirect } from "next/navigation";
import { destroySession } from "@/server/auth/session";
import { headers } from "next/headers";
import { isolationEnabled, surfaceOf } from "@/server/security/host-policy";

export async function logoutAction() {
  const admin = isolationEnabled() && surfaceOf(await headers()) === "admin";
  await destroySession();
  redirect(admin ? "/admin/connexion" : "/?deconnecte=1");
}
