"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState, useSyncExternalStore, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CalendarPlus, Check, Clock, MapPin, Navigation, Share2, Shirt, X } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { formatDateLong, formatTime } from "@/lib/dates";
import { markViewed, submitRsvp } from "./actions";
import { STYLES, defaultInviteText, defaultStyle } from "./styles";
import type { InviteData } from "./types";

const AGE: Record<string, string> = { crianca_0_5: "criança até 5 anos", crianca_6_12: "criança de 6 a 12" };

// ---------- relógio (só no navegador: evita diferença entre servidor e cliente) ----------
const tick = {
  subscribe(cb: () => void) {
    const id = window.setInterval(cb, 30_000);
    return () => window.clearInterval(id);
  },
  now: () => Math.floor(Date.now() / 30_000),
};
function useNowBucket() {
  return useSyncExternalStore(tick.subscribe, tick.now, () => null);
}
const reducedMotion = {
  subscribe(cb: () => void) {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    m.addEventListener("change", cb);
    return () => m.removeEventListener("change", cb);
  },
  get: () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
};

function Countdown({ date, time }: { date: string; time: string | null }) {
  const bucket = useNowBucket();
  if (bucket === null) return <div className="h-[72px]" aria-hidden="true" />;
  const target = Date.parse(`${date}T${(time ?? "12:00").slice(0, 5)}:00-03:00`);
  const diff = Math.max(0, target - bucket * 30_000);
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const cell = (n: number, l: string) => (
    <div className="flex flex-col items-center min-w-16">
      <span className="font-display text-[40px] leading-none tabular">{n}</span>
      <span className="mt-1 text-[11px] uppercase tracking-[.14em] text-[var(--c-muted)]">{l}</span>
    </div>
  );
  return (
    <div className="flex justify-center gap-4" role="timer" aria-label={`Faltam ${d} dias, ${h} horas e ${m} minutos`}>
      {cell(d, d === 1 ? "dia" : "dias")}
      {cell(h, "horas")}
      {cell(m, "min")}
    </div>
  );
}

/** Abertura: envelope que se abre ao tocar, ou revelação em íris. Uma animação só, ~1,2 s. */
function Opening({ kind, title, onDone, contained }: { kind: "envelope" | "iris"; title: string; onDone: () => void; contained: boolean }) {
  const [opening, setOpening] = useState(false);
  const reduce = useSyncExternalStore(reducedMotion.subscribe, reducedMotion.get, () => false);
  const open = () => {
    if (opening) return;
    setOpening(true);
    window.setTimeout(onDone, reduce ? 250 : 1250);
  };
  // Na prévia, cobre só a altura visível da moldura (720px), não o convite inteiro.
  const pos = contained ? "absolute inset-x-0 top-0 h-[720px]" : "fixed inset-0";
  if (kind === "iris") {
    return (
      <button
        type="button"
        onClick={open}
        aria-label="Abrir o convite"
        className={cn(pos, "z-40 flex items-center justify-center bg-[var(--c-button)] jk-iris", opening && "jk-iris-open")}
      >
        <span className={cn("flex flex-col items-center gap-3 text-[var(--c-button-text)] transition-opacity duration-300", opening && "opacity-0")}>
          <img src="/brand/monograma-jk-branco.svg" alt="" className="w-14 opacity-90" />
          <span className="font-display text-[30px] px-6 text-center leading-tight">{title}</span>
          <span className="text-xs uppercase tracking-[.2em] opacity-80">Toque para abrir</span>
        </span>
      </button>
    );
  }
  // Envelope centralizado sobre o fundo do estilo: corpo, aba que vira para cima,
  // selo de cera com o monograma e uma carta que sobe ao abrir.
  return (
    <button
      type="button"
      onClick={open}
      aria-label="Abrir o convite"
      className={cn(pos, "z-40 flex flex-col items-center justify-center gap-7 overflow-hidden bg-[var(--c-bg)] px-6 jk-env", opening && "jk-env-open")}
    >
      <span className="jk-env-text flex flex-col items-center gap-1 text-[var(--c-ink)]">
        <span className="text-[11px] uppercase tracking-[.24em] text-[var(--c-muted)]">Você recebeu um convite</span>
        <span className="font-display text-[34px] leading-tight text-center">{title}</span>
      </span>

      <span className="jk-env-box relative block w-[min(300px,100%)] aspect-[4/3] [perspective:900px]">
        {/* carta */}
        <span className="jk-env-letter absolute inset-x-[7%] top-[8%] bottom-[6%] rounded-[6px] bg-[var(--c-surface)] shadow-[0_2px_10px_rgba(0,0,0,.12)] flex flex-col items-center justify-start pt-[14%]">
          <span className="font-display text-[22px] text-[var(--c-ink)]">{title}</span>
          <span className="mt-1 h-px w-12 bg-[var(--c-accent)]" />
        </span>
        {/* fundo do envelope atrás da carta; na frente, as dobras laterais e de baixo */}
        <span className="absolute inset-0 z-0 rounded-[8px] bg-[var(--c-button)] brightness-[.85] shadow-[0_18px_40px_rgba(0,0,0,.22)]" />
        <span className="absolute inset-0 z-[2] rounded-[8px] bg-[var(--c-button)] brightness-[1.12] [clip-path:polygon(0_100%,50%_48%,100%_100%)]" />
        <span className="absolute inset-0 z-[2] rounded-[8px] bg-[var(--c-button)] [clip-path:polygon(0_0,48%_55%,0_100%)]" />
        <span className="absolute inset-0 z-[2] rounded-[8px] bg-[var(--c-button)] [clip-path:polygon(100%_0,52%_55%,100%_100%)]" />
        {/* aba */}
        <span className="jk-env-flap absolute inset-x-0 top-0 h-[58%] bg-[var(--c-button)] brightness-[1.22] [clip-path:polygon(0_0,100%_0,50%_100%)]" />
        {/* selo */}
        <span className="jk-env-seal absolute left-1/2 top-[58%] flex size-[72px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-[var(--c-surface)] bg-[var(--c-accent)] shadow-[0_6px_16px_rgba(0,0,0,.3),inset_0_-3px_6px_rgba(0,0,0,.2)]">
          <img src="/brand/monograma-jk-branco.svg" alt="" className="w-8" />
        </span>
      </span>

      <span className="jk-env-text text-[12px] uppercase tracking-[.22em] text-[var(--c-muted)]">Toque para abrir</span>
    </button>
  );
}

const ANIMATIONS = `
.jk-iris { clip-path: circle(150% at 50% 50%); transition: clip-path 1.2s cubic-bezier(.65,0,.35,1); }
.jk-iris-open { clip-path: circle(0% at 50% 50%); }
.jk-env { transition: opacity .45s ease .85s; }
.jk-env-open { opacity: 0; }
.jk-env-flap { transform-origin: top; transition: transform .6s cubic-bezier(.65,0,.35,1); z-index: 3; }
.jk-env-open .jk-env-flap { transform: rotateX(180deg); z-index: 0; }
.jk-env-seal { transition: opacity .25s ease, transform .35s ease; z-index: 4; }
.jk-env-open .jk-env-seal { opacity: 0; transform: translate(-50%, -50%) scale(.6); }
.jk-env-letter { transition: transform .6s cubic-bezier(.16,1,.3,1) .4s; z-index: 1; }
.jk-env-open .jk-env-letter { transform: translateY(-48%); }
.jk-env-text { transition: opacity .3s ease; }
.jk-env-open .jk-env-text { opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .jk-iris, .jk-env, .jk-env-flap, .jk-env-letter, .jk-env-seal { transition: opacity .2s linear !important; clip-path: none !important; transform: none !important; }
  .jk-iris-open, .jk-env-open { opacity: 0; }
}`;

function Block({ icon, title, children }: { icon: Parameters<typeof Icon>[0]["icon"]; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[var(--c-radius)] bg-[var(--c-surface)] p-5 shadow-[0_1px_0_rgba(0,0,0,.04)] border border-[color-mix(in_srgb,var(--c-accent)_18%,transparent)]">
      <h2 className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[.14em] text-[var(--c-accent)]">
        <Icon icon={icon} size={16} /> {title}
      </h2>
      <div className="mt-2 text-[var(--c-ink)]">{children}</div>
    </section>
  );
}

/**
 * O convite. Com `token`, é o convite real (RSVP ativo). Sem token, é a prévia do editor.
 * `contained`: a prévia fica dentro de uma moldura (sem tela cheia).
 */
export function InviteView({
  data,
  token,
  coverUrl,
  qrSvg,
  contained = false,
  showOpening = true,
}: {
  data: InviteData;
  token: string | null;
  coverUrl: string | null;
  qrSvg?: string | null;
  contained?: boolean;
  showOpening?: boolean;
}) {
  const t = data.template;
  const styleKey = t?.style ?? defaultStyle(data.event.type);
  const s = STYLES[styleKey];
  const [opened, setOpened] = useState(!showOpening);
  const title = t?.display_title || data.event.title;
  const text = t?.invite_text || defaultInviteText(data.event.type, data.hosts);
  const showCountdown = t?.show_countdown ?? true;
  const showMap = t?.show_map ?? true;
  const ev = data.event;

  useEffect(() => {
    if (token) void markViewed(token);
  }, [token]);

  const vars = {
    "--c-bg": s.bg,
    "--c-surface": s.surface,
    "--c-ink": s.ink,
    "--c-muted": s.muted,
    "--c-accent": s.accent,
    "--c-button": s.button,
    "--c-button-text": s.buttonText,
    "--c-radius": s.radius,
  } as CSSProperties;

  const directions = ev.venue_address
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${ev.venue_name ?? ""} ${ev.venue_address}`)}`
    : null;

  return (
    <div style={vars} className={cn("relative bg-[var(--c-bg)] text-[var(--c-ink)] font-sans", contained ? "min-h-full" : "min-h-dvh")}>
      <style>{ANIMATIONS}</style>
      {!opened ? <Opening kind={t?.opening ?? "envelope"} title={title} onDone={() => setOpened(true)} contained={contained} /> : null}

      {/* Primeira dobra: foto em tela cheia com véu */}
      <header className={cn("relative flex flex-col justify-end overflow-hidden", contained ? "min-h-[560px]" : "min-h-[100svh]")}>
        {coverUrl ? (
          <img src={coverUrl} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0" style={{ background: s.button }} />
        )}
        <div className="absolute inset-0" style={{ background: s.veil }} />
        <div className="relative px-6 pb-12 pt-24 text-center" style={{ color: s.coverText }}>
          <p className="text-[13px] uppercase tracking-[.22em] opacity-90">Olá, {data.group.name}</p>
          <h1 className="mt-4 font-display text-[52px] sm:text-[64px] leading-[1.02] font-medium" style={{ color: s.coverText }}>
            {title}
          </h1>
          <p className="mx-auto mt-4 max-w-md font-display text-[21px] italic leading-snug opacity-95">{text}</p>
          <p className="mt-6 text-[15px] tracking-wide first-letter:uppercase">
            {formatDateLong(ev.date)}
            {ev.start_time ? ` · ${formatTime(ev.start_time)}` : ""}
          </p>
          <p aria-hidden="true" className="mt-6 text-2xl opacity-80">
            {s.ornament}
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-xl space-y-4 px-4 py-10">
        {showCountdown ? (
          <section className="py-4 text-center">
            <p className="mb-4 text-[12px] font-semibold uppercase tracking-[.14em] text-[var(--c-accent)]">Contagem regressiva</p>
            <Countdown date={ev.date} time={ev.start_time} />
          </section>
        ) : null}

        <Block icon={CalendarDays} title="Quando">
          <p className="font-display text-[24px] leading-snug first-letter:uppercase">{formatDateLong(ev.date)}</p>
          {ev.start_time ? (
            <p className="mt-1 flex items-center gap-1.5 text-[var(--c-muted)]">
              <Icon icon={Clock} size={16} /> {formatTime(ev.start_time)}
              {ev.end_time ? ` às ${formatTime(ev.end_time)}` : ""}
            </p>
          ) : null}
          {token ? (
            <a href={`/c/${token}/agenda.ics`} className="mt-3 inline-flex items-center gap-1.5 min-h-11 text-[15px] font-medium text-[var(--c-accent)] underline-offset-4 hover:underline">
              <Icon icon={CalendarPlus} size={18} /> Adicionar à agenda
            </a>
          ) : null}
        </Block>

        {ev.venue_name || ev.venue_address ? (
          <Block icon={MapPin} title="Onde">
            {ev.venue_name ? <p className="font-display text-[24px] leading-snug">{ev.venue_name}</p> : null}
            {ev.venue_address ? <p className="mt-1 text-[var(--c-muted)]">{ev.venue_address}</p> : null}
            {showMap ? (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {ev.venue_map_url ? (
                  <a href={ev.venue_map_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-1.5 min-h-11 rounded-[8px] border border-[var(--c-accent)] text-[14.5px] font-medium text-[var(--c-ink)]">
                    <Icon icon={MapPin} size={17} /> Abrir no mapa
                  </a>
                ) : null}
                {directions ? (
                  <a href={directions} target="_blank" rel="noopener noreferrer" className={cn("inline-flex items-center justify-center gap-1.5 min-h-11 rounded-[8px] bg-[var(--c-button)] text-[14.5px] font-medium text-[var(--c-button-text)]", !ev.venue_map_url && "col-span-2")}>
                    <Icon icon={Navigation} size={17} /> Como chegar
                  </a>
                ) : null}
              </div>
            ) : null}
          </Block>
        ) : null}

        {ev.dress_code ? (
          <Block icon={Shirt} title="Traje">
            <p className="font-display text-[24px]">{ev.dress_code}</p>
          </Block>
        ) : null}

        {t?.host_message ? (
          <section className="px-2 py-6 text-center">
            <p className="font-display text-[22px] italic leading-snug">“{t.host_message}”</p>
            {data.hosts.length ? <p className="mt-2 text-sm text-[var(--c-muted)]">{data.hosts.map((h) => h.split(" ")[0]).join(" e ")}</p> : null}
          </section>
        ) : null}

        <Rsvp data={data} token={token} qrSvg={qrSvg ?? null} />

        {token ? <ShareInvite title={title} /> : null}
      </main>

      <footer className="pb-10 pt-4 text-center text-xs text-[var(--c-muted)]">
        <a href={data.site_url ?? "https://www.jkcerimonial.com.br"} target="_blank" rel="noopener" className="inline-flex items-center gap-2 min-h-11">
          <img src="/brand/monograma-jk-verde.svg" alt="" className={cn("h-5 w-auto", styleKey === "festa" && "invert")} />
          Cerimonial e assessoria: JK Cerimonial
        </a>
        <p className="mx-auto mt-1 max-w-sm px-6 opacity-80">
          Seus dados servem só para a organização deste evento e são apagados depois dele.
        </p>
      </footer>
    </div>
  );
}

function ShareInvite({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="pt-2 text-center">
      <button
        type="button"
        onClick={async () => {
          const url = window.location.href.split("#")[0];
          if (navigator.share) {
            await navigator.share({ title: `Convite · ${title}`, url }).catch(() => {});
          } else {
            await navigator.clipboard.writeText(url).catch(() => {});
            setCopied(true);
          }
        }}
        className="inline-flex items-center gap-1.5 min-h-11 text-sm text-[var(--c-muted)] underline-offset-4 hover:underline"
      >
        <Icon icon={Share2} size={16} /> {copied ? "Link copiado" : "Salvar ou compartilhar o convite"}
      </button>
    </div>
  );
}

/** Confirmação de presença: "Vou" / "Não vou", quem vai, observação e recado. */
function Rsvp({ data, token, qrSvg }: { data: InviteData; token: string | null; qrSvg: string | null }) {
  const confirmed = data.people.filter((p) => p.rsvp_status === "confirmado");
  const [editing, setEditing] = useState(!data.answered);
  const [attending, setAttending] = useState<boolean | null>(null);
  const [going, setGoing] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(data.people.map((p, i) => [p.id, data.answered ? p.rsvp_status === "confirmado" : i < data.group.max_seats])),
  );
  // Uma observação só (restrição alimentar etc.), gravada na primeira pessoa que vai.
  const [restriction, setRestriction] = useState(() => data.people.find((p) => p.notes)?.notes ?? "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const count = Object.values(going).filter(Boolean).length;
  const single = data.people.length === 1;

  if (data.closed && !data.answered) {
    return (
      <section className="rounded-[var(--c-radius)] bg-[var(--c-surface)] p-6 text-center">
        <p className="font-display text-[26px]">Confirmações encerradas</p>
        <p className="mt-1 text-[var(--c-muted)]">O prazo terminou. Se precisar, fale com os anfitriões.</p>
      </section>
    );
  }

  if (!editing) {
    const yes = confirmed.length > 0;
    return (
      <section id="confirmacao" className="rounded-[var(--c-radius)] bg-[var(--c-surface)] p-6 text-center">
        <p className="text-[12px] font-semibold uppercase tracking-[.14em] text-[var(--c-accent)]">Sua resposta</p>
        <p className="mt-2 font-display text-[30px] leading-tight">{yes ? "Presença confirmada!" : "Que pena que não poderá vir"}</p>
        {yes ? (
          <>
            <p className="mt-1 text-[var(--c-muted)]">{confirmed.map((p) => p.name.split(" ")[0]).join(", ").replace(/, ([^,]*)$/, " e $1")}</p>
            {qrSvg ? (
              <div className="mt-5 flex flex-col items-center">
                <div className="rounded-[12px] bg-white p-3" dangerouslySetInnerHTML={{ __html: qrSvg }} role="img" aria-label="QR code de entrada" />
                <p className="mt-2 text-sm text-[var(--c-muted)]">Mostre na entrada para agilizar a recepção.</p>
              </div>
            ) : null}
          </>
        ) : (
          <p className="mt-1 text-[var(--c-muted)]">Obrigado por avisar.</p>
        )}
        {!data.closed ? (
          <button type="button" onClick={() => setEditing(true)} className="mt-4 min-h-11 text-sm text-[var(--c-accent)] underline underline-offset-4">
            Mudar resposta
          </button>
        ) : null}
      </section>
    );
  }

  const send = (isGoing: boolean) =>
    start(async () => {
      setError(null);
      if (!token) {
        setError("Esta é só uma prévia: a confirmação funciona no convite enviado.");
        return;
      }
      const r = await submitRsvp(token, {
        attending: isGoing,
        people: data.people.map((p) => {
          const target = data.people.find((x) => going[x.id])?.id ?? data.people[0].id;
          return p.id === target && isGoing
            ? { id: p.id, going: Boolean(going[p.id]), notes: restriction }
            : { id: p.id, going: isGoing && Boolean(going[p.id]) };
        }),
        message,
      });
      if (r.error) setError(r.error);
      else {
        setEditing(false);
        router.refresh();
        document.getElementById("confirmacao")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });

  return (
    <section id="confirmacao" className="rounded-[var(--c-radius)] bg-[var(--c-surface)] p-6">
      <p className="text-center text-[12px] font-semibold uppercase tracking-[.14em] text-[var(--c-accent)]">Confirme sua presença</p>
      <p className="mt-1 text-center font-display text-[28px] leading-tight">{single ? "Você vem?" : "Vocês vêm?"}</p>
      {data.event.rsvp_deadline ? <p className="text-center text-sm text-[var(--c-muted)]">Responda até {data.event.rsvp_deadline.split("-").reverse().join("/")}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Resposta">
        <button
          type="button"
          role="radio"
          aria-checked={attending === true}
          onClick={() => setAttending(true)}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 min-h-13 px-2 rounded-[8px] border text-[15px] font-medium transition-colors",
            attending === true ? "bg-[var(--c-button)] text-[var(--c-button-text)] border-transparent" : "border-[var(--c-accent)] text-[var(--c-ink)]",
          )}
        >
          <Icon icon={Check} size={18} /> {single ? "Vou" : "Vamos"}
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={attending === false}
          onClick={() => setAttending(false)}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 min-h-13 px-2 rounded-[8px] border text-[15px] font-medium transition-colors",
            attending === false ? "bg-[var(--c-button)] text-[var(--c-button-text)] border-transparent" : "border-[var(--c-accent)] text-[var(--c-ink)]",
          )}
        >
          <Icon icon={X} size={18} /> {single ? "Não vou" : "Não vamos"}
        </button>
      </div>

      {attending ? (
        <div className="mt-5">
          {!single ? (
            <fieldset>
              <legend className="mb-2 text-sm text-[var(--c-muted)] tabular">
                Quem vai? {count} de {data.group.max_seats} lugar{data.group.max_seats > 1 ? "es" : ""}
              </legend>
              <ul className="space-y-1">
                {data.people.map((p) => {
                  const disabled = !going[p.id] && count >= data.group.max_seats;
                  return (
                    <li key={p.id}>
                      <label className={cn("flex items-center gap-3 min-h-12 rounded-[8px] px-2", disabled && "opacity-50")}>
                        <input
                          type="checkbox"
                          checked={Boolean(going[p.id])}
                          disabled={disabled}
                          onChange={(e) => setGoing((g) => ({ ...g, [p.id]: e.target.checked }))}
                          className="size-5 accent-[var(--c-button)]"
                        />
                        <span>
                          {p.name}
                          {AGE[p.age_range] ? <span className="text-sm text-[var(--c-muted)]"> · {AGE[p.age_range]}</span> : null}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          ) : null}
          <label className="mt-4 block text-sm text-[var(--c-muted)]">
            Restrição alimentar ou algo que devamos saber? (opcional)
            <input
              value={restriction}
              onChange={(e) => setRestriction(e.target.value)}
              maxLength={300}
              className="mt-1 w-full min-h-11 rounded-[8px] border border-[color-mix(in_srgb,var(--c-accent)_35%,transparent)] bg-transparent px-3 text-[var(--c-ink)]"
            />
          </label>
        </div>
      ) : null}

      {attending !== null ? (
        <>
          <label className="mt-4 block text-sm text-[var(--c-muted)]">
            Recado para os anfitriões (opcional)
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              maxLength={1000}
              className="mt-1 w-full rounded-[8px] border border-[color-mix(in_srgb,var(--c-accent)_35%,transparent)] bg-transparent px-3 py-2 text-[var(--c-ink)]"
            />
          </label>
          {error ? (
            <p role="alert" className="mt-3 text-sm font-medium text-[#B5543A]">
              {error}
            </p>
          ) : null}
          <button
            type="button"
            disabled={pending || (attending && count === 0)}
            onClick={() => send(attending)}
            className="mt-4 w-full min-h-13 rounded-[8px] bg-[var(--c-button)] text-[16px] font-semibold text-[var(--c-button-text)] disabled:opacity-60"
          >
            {pending ? "Enviando…" : attending ? "Confirmar presença" : "Enviar resposta"}
          </button>
        </>
      ) : null}
    </section>
  );
}
