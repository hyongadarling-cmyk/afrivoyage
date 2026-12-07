"use client";

import { DEMO } from "@/lib/demo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AfriMark, AlertIcon, CheckIcon, ChevronIcon, LockIcon, ShieldIcon, UsersIcon } from "@/components/Icons";
import { ProviderMark } from "@/components/Logos";
import { cn } from "@/lib/utils";

/* Où aller après connexion : le lien demandé d'abord ; sinon l'espace de l'agence, ou l'accueil (l'admin y trouve son bouton) */
function afterLogin(role: string | undefined, next?: string | null) {
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return role === "agency" ? "/agence" : role === "admin" ? "/" : "/mes-voyages";
}

export function AuthForms({ mode = "login", next = "/mes-voyages" }: { mode?: string; next?: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "signup">(mode === "agency" || mode === "signup" ? "signup" : "login");
  const [role, setRole] = useState<"traveler" | "agency">(mode === "agency" ? "agency" : "traveler");
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    agencyName: "",
    city: "Douala",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [provider, setProvider] = useState<null | "google" | "apple" | "facebook">(null);
  const [otpStep, setOtpStep] = useState<"idle" | "sent">("idle");
  const [otpPhone, setOtpPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);

  function set(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  const PROVIDERS = [
    {
      key: "google" as const,
      label: "Google",
      account: "parvel.hyonga@gmail.com",
      name: "Parvel Hyonga",
      tone: "#fffdf9",
    },
    { key: "apple" as const, label: "Apple", account: "parvel@icloud.com", name: "Parvel Hyonga", tone: "#14201a" },
    {
      key: "facebook" as const,
      label: "Facebook",
      account: "parvel.h@afrivoyage.cm",
      name: "Parvel Hyonga",
      tone: "#fffdf9",
    },
  ];

  async function oauth(selected: (typeof PROVIDERS)[number]) {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "oauth", provider: selected.key, name: selected.name, email: selected.account }),
    });
    const data = await response.json();
    setBusy(false);
    setProvider(null);
    if (!response.ok) {
      setError(data.error ?? "Connexion sociale impossible.");
      return;
    }
    setNotice(data.message);
    router.push(afterLogin(data.user?.role, next));
    router.refresh();
  }

  async function sendOtp() {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "otp-send", phone: otpPhone }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(data.error ?? "Envoi du code impossible.");
      return;
    }
    setDemoCode(data.demoCode ?? null);
    setOtpStep("sent");
    setNotice(data.message);
  }

  async function verifyOtp() {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "otp-verify", phone: otpPhone, code: otpCode }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(data.error ?? "Code refusé.");
      return;
    }
    router.push(next || "/mes-voyages");
    router.refresh();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: tab, role, ...form }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(data.error ?? "Impossible de continuer.");
      return;
    }
    const target = afterLogin(data.user?.role, next);
    router.push(target);
    router.refresh();
  }

  function demo(kind: "traveler" | "agency") {
    setTab("login");
    setRole(kind);
    setForm((current) => ({
      ...current,
      email: kind === "traveler" ? "parvel@afrivoyage.cm" : "contact@general-express.cm",
      password: kind === "traveler" ? "demo1234" : "agence1234",
    }));
    setError(null);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_.9fr] lg:items-start">
      <div className="rounded-[30px] border border-ink/12 bg-paper p-6 shadow-[0_40px_90px_-60px_rgba(20,32,26,.8)] sm:p-8">
        <div className="flex items-center gap-3">
          <AfriMark className="h-11 w-11" />
          <div>
            <p className="font-display text-lg font-extrabold leading-none">
              {tab === "login" ? "Content de vous revoir" : "Rejoignez AfriVoyage"}
            </p>
            <p className="mt-1.5 text-xs text-ink-soft">
              {tab === "login"
                ? "Vos billets, vos préférences et vos points AfriRewards vous attendent."
                : "Créez un compte voyageur ou inscrivez votre agence partenaire."}
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-1 rounded-full border border-ink/10 bg-sand/60 p-1">
          {(["login", "signup"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "rounded-full px-4 py-2.5 font-display text-sm font-extrabold transition",
                tab === key ? "bg-ink text-paper shadow" : "text-ink-soft hover:text-ink",
              )}
            >
              {key === "login" ? "Connexion" : "Inscription"}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {DEMO && (<>
          <div className="grid gap-2 sm:grid-cols-3">
            {PROVIDERS.map((item) => (
              <button
                key={item.key}
                type="button"
                disabled={busy}
                onClick={() => setProvider(item.key)}
                className="flex items-center justify-center gap-2 rounded-xl border border-ink/12 bg-paper px-3 py-3 text-xs font-extrabold text-ink transition hover:-translate-y-0.5 hover:border-orange hover:shadow-[0_16px_28px_-20px_rgba(20,32,26,.8)] disabled:opacity-60"
              >
                <ProviderMark provider={item.key} className="h-4.5 w-4.5" />
                Continuer avec {item.label}
              </button>
            ))}
          </div>

          <div className="mt-5 rounded-2xl border border-ink/12 bg-sand/50 p-4">
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
              <ProviderMark provider="phone" className="h-3.5 w-3.5 text-forest" /> Connexion par code SMS (sans mot
              de passe)
            </p>
            {otpStep === "idle" ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  value={otpPhone}
                  onChange={(event) => setOtpPhone(event.target.value)}
                  placeholder="+237 6 99 00 11 22"
                  className="h-11 min-w-[200px] flex-1 rounded-xl border border-ink/12 bg-paper px-3 text-sm font-semibold outline-none focus:border-orange"
                />
                <button
                  type="button"
                  onClick={sendOtp}
                  disabled={busy}
                  className="h-11 rounded-xl bg-forest px-5 font-display text-xs font-extrabold text-paper transition hover:bg-moss disabled:opacity-60"
                >
                  Recevoir le code
                </button>
              </div>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
                <input
                  value={otpCode}
                  onChange={(event) => setOtpCode(event.target.value)}
                  placeholder="Code à 6 chiffres"
                  inputMode="numeric"
                  className="h-11 rounded-xl border border-ink/12 bg-paper px-3 text-center font-mono text-lg font-extrabold tracking-[0.4em] outline-none focus:border-orange"
                />
                <button
                  type="button"
                  onClick={verifyOtp}
                  disabled={busy}
                  className="h-11 rounded-xl bg-orange px-5 font-display text-xs font-extrabold text-paper transition hover:bg-ember disabled:opacity-60"
                >
                  Vérifier le code
                </button>
                {demoCode && (
                  <p className="text-[11px] font-semibold text-ink-soft sm:col-span-2">
                    Démo : le code envoyé par SMS est <span className="font-mono font-extrabold text-forest">{demoCode}</span>.
                  </p>
                )}
              </div>
            )}
          </div>

          </>)}

          {DEMO && (<div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-ink/12" />
            <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">ou avec e-mail</span>
            <span className="h-px flex-1 bg-ink/12" />
          </div>)}
        </div>

        {notice && (
          <p className="mb-4 flex items-start gap-2 rounded-xl border border-forest/30 bg-forest/8 p-3 text-xs font-semibold text-forest">
            <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {notice}
          </p>
        )}

        {tab === "signup" && (
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {(
              [
                { key: "traveler", title: "Je suis voyageur", text: "Je réserve et je paie mes trajets", icon: UsersIcon },
                { key: "agency", title: "Je suis une agence", text: "Je vends mes départs et je valide les QR", icon: ShieldIcon },
              ] as const
            ).map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setRole(option.key)}
                className={cn(
                  "rounded-2xl border-2 p-4 text-left transition",
                  role === option.key ? "border-orange bg-orange/6" : "border-ink/10 bg-sand/40 hover:border-ink/25",
                )}
              >
                <option.icon className={cn("h-5 w-5", role === option.key ? "text-orange" : "text-ink-soft")} />
                <p className="mt-2 font-display text-sm font-extrabold">{option.title}</p>
                <p className="mt-1 text-xs text-ink-soft">{option.text}</p>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={submit} className="mt-6 grid gap-4">
          {tab === "signup" && (
            <>
              <Field label={role === "agency" ? "Nom du responsable" : "Nom complet"} value={form.name} onChange={(v) => set("name", v)} placeholder="Parvel Hyonga" />
              {role === "agency" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nom de l'agence" value={form.agencyName} onChange={(v) => set("agencyName", v)} placeholder="Express du Nord" />
                  <Field label="Ville principale" value={form.city} onChange={(v) => set("city", v)} placeholder="Douala" />
                </div>
              )}
              <Field label="Téléphone (Mobile Money)" value={form.phone} onChange={(v) => set("phone", v)} placeholder="+237 6 99 00 11 22" />
            </>
          )}
          <Field label="E-mail" type="email" value={form.email} onChange={(v) => set("email", v)} placeholder="vous@exemple.cm" />
          <Field label="Mot de passe" type="password" value={form.password} onChange={(v) => set("password", v)} placeholder="6 caractères minimum" />

          {error && (
            <p className="flex items-start gap-2 rounded-xl border border-danger/35 bg-danger/8 p-3 text-sm font-semibold text-danger">
              <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-orange px-6 py-3.5 font-display text-sm font-extrabold text-paper shadow-[0_18px_34px_-18px_rgba(255,110,0,.95)] transition hover:bg-ember disabled:opacity-60"
          >
            {busy ? "Un instant…" : tab === "login" ? "Se connecter" : role === "agency" ? "Inscrire mon agence" : "Créer mon compte"}
            {!busy && <ChevronIcon className="h-4 w-4" />}
          </button>
        </form>

        {DEMO && (
        <div className="mt-6 rounded-2xl border border-dashed border-ink/20 bg-sand/50 p-4">
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
            <LockIcon className="h-3.5 w-3.5 text-forest" /> Comptes de démonstration
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => demo("traveler")}
              className="rounded-full border border-ink/12 bg-paper px-4 py-2 text-xs font-extrabold transition hover:border-orange hover:text-ember"
            >
              Voyageur · parvel@afrivoyage.cm
            </button>
            <button
              type="button"
              onClick={() => demo("agency")}
              className="rounded-full border border-ink/12 bg-paper px-4 py-2 text-xs font-extrabold transition hover:border-forest hover:text-forest"
            >
              Agence · contact@general-express.cm
            </button>
          </div>
          <p className="mt-2 text-[11px] text-ink-soft">
            Cliquez pour pré-remplir, puis validez. Mots de passe : demo1234 / agence1234.
          </p>
        </div>
        )}
      </div>

      {provider && (
        <div
          className="fixed inset-0 z-[80] grid place-items-center bg-ink/70 p-4 backdrop-blur-sm"
          onClick={() => setProvider(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-[26px] border border-ink/12 bg-paper shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {(() => {
              const selected = PROVIDERS.find((item) => item.key === provider)!;
              return (
                <>
                  <div
                    className="flex items-center gap-3 px-6 py-5"
                    style={{ backgroundColor: selected.key === "apple" ? "#14201a" : "#f6f2ea" }}
                  >
                    <ProviderMark
                      provider={selected.key}
                      className={cn("h-6 w-6", selected.key === "apple" && "text-paper")}
                    />
                    <p
                      className={cn(
                        "font-display text-base font-extrabold",
                        selected.key === "apple" ? "text-paper" : "text-ink",
                      )}
                    >
                      Se connecter avec {selected.label}
                    </p>
                  </div>
                  <div className="p-6">
                    <div className="flex items-center gap-3 rounded-2xl border border-ink/12 bg-sand/60 p-3.5">
                      <span className="grid h-11 w-11 place-items-center rounded-full bg-forest font-display text-sm font-extrabold text-paper">
                        {selected.name
                          .split(" ")
                          .map((word) => word[0])
                          .join("")}
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-extrabold">{selected.name}</p>
                        <p className="truncate text-xs text-ink-soft">{selected.account}</p>
                      </div>
                    </div>

                    <p className="mt-5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
                      AfriVoyage aura accès à
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm text-ink-soft">
                      {["Votre nom et votre adresse e-mail", "La création de votre portefeuille de voyages", "Aucune publication sur votre profil"].map(
                        (item) => (
                          <li key={item} className="flex gap-2">
                            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                            {item}
                          </li>
                        ),
                      )}
                    </ul>

                    <div className="mt-6 flex gap-2">
                      <button
                        type="button"
                        onClick={() => oauth(selected)}
                        disabled={busy}
                        className="flex-1 rounded-full bg-orange px-5 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember disabled:opacity-60"
                      >
                        {busy ? "Connexion…" : "Continuer"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setProvider(null)}
                        className="rounded-full border border-ink/15 px-5 py-3 font-display text-sm font-extrabold text-ink-soft transition hover:border-ink hover:text-ink"
                      >
                        Annuler
                      </button>
                    </div>
                    <p className="mt-4 text-[11px] leading-relaxed text-ink-soft">
                      Écran de consentement simulé pour la démonstration. En production, cette étape est la redirection
                      OAuth native vers {selected.key === "apple" ? "appleid.apple.com (Sign in with iPhone)" : selected.key === "google" ? "accounts.google.com" : "facebook.com"} avec vos identifiants clients.
                    </p>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      <aside className="space-y-4">
        <div className="rounded-[26px] border border-ink/12 bg-ink p-6 text-sand">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold">Pourquoi un compte ?</p>
          <ul className="mt-4 space-y-3 text-sm">
            {[
              "Un QR unique par passager, avec photo de contrôle à l'embarquement.",
              "Reçu SMS instantané, valable même sans connexion internet.",
              "Liste d'attente par zone : SMS dès qu'une place avant se libère.",
              "Contact de confiance, partage d'itinéraire et bouton SOS.",
              "AfriRewards : 64 points par trajet, le 10ème voyage offert.",
            ].map((item) => (
              <li key={item} className="flex gap-2.5 text-sand/75">
                <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-orange" />
                <span className="leading-snug">{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[26px] border border-forest/25 bg-forest/8 p-6">
          <p className="font-display text-sm font-extrabold text-forest">Agence partenaire</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            L'inscription demande une caution numérique (500 000 FCFA) qui garantit les remboursements voyageurs. Vous
            obtenez aussitôt un tableau de bord : trajets, bus, plans de sièges, réservations, validation QR et alertes de
            conduite.
          </p>
          <Link href="/agence" className="mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-forest hover:text-orange">
            Espace agence <ChevronIcon className="h-4 w-4" />
          </Link>
        </div>
      </aside>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-12 w-full rounded-xl border border-ink/12 bg-sand/50 px-4 text-sm font-semibold outline-none transition focus:border-orange focus:bg-paper"
      />
    </label>
  );
}
