import React from "react";
import { t } from "../i18n.js";

export default function AccountDeletionInfo() {
  return (
    <main className="center" aria-labelledby="account-deletion-title">
      <section className="panel">
        <h1 id="account-deletion-title">{t("Request account deletion")}</h1>
        <p>
          {t(
            "Students, parents, teachers and other users must request account deletion through their respective institution.",
          )}
        </p>
        <p>
          {t(
            "Sign in to GAINT Academy and submit a password-confirmed account deletion request, or follow your institution's account-support process.",
          )}
        </p>
        <p>
          {t(
            "GAINT Academy does not publish a global account-deletion email address or contact URL.",
          )}
        </p>
        <a className="primary" href="/">
          {t("Sign in")}
        </a>
      </section>
    </main>
  );
}
