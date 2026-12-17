import Backup from "./Backup";
import { askGemini } from "./assistant";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  MessageCircle,
  LayoutDashboard,
  Users,
  Package,
  CalendarDays,
  BookOpen,
  Sparkles,
  Settings,
  ChevronDown,
  Search,
  Plus,
  ArrowUpRight,
  Check,
  CheckCheck,
  Send,
  ChevronLeft,
  X,
  Headphones,
  MoreHorizontal,
  ShieldCheck,
  Clock,
  ArrowRight,
  Trash2,
  Pencil,
  Store,
  Menu,
  FlaskConical,
  Leaf,
} from "lucide-react";
import {
  initial,
  defaultGreeting,
  localDate,
  uid,
  now,
  reply,
  type Business,
  type Chat,
  type Message,
} from "./data";
function readFields(form: HTMLFormElement) {
  const fields = Object.fromEntries(new FormData(form).entries()) as Record<
    string,
    string
  >;
  for (const [key, value] of Object.entries(fields)) {
    fields[key] = value.trim();
    if (!fields[key]) {
      const input = form.elements.namedItem(key) as HTMLInputElement;
      input.setCustomValidity("Enter a value other than spaces.");
      input.reportValidity();
      return null;
    }
  }
  return fields;
}
function clearError(e: FormEvent<HTMLFormElement>) {
  if (
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement
  )
    e.target.setCustomValidity("");
}
const nav = [
  ["Overview", LayoutDashboard],
  ["Inbox", MessageCircle],
  ["Customers", Users],
  ["Products", Package],
  ["Appointments", CalendarDays],
  ["Knowledge base", BookOpen],
  ["Assistant", Sparkles],
  ["Settings", Settings],
] as const;
const initials = (s: string) =>
  s
    .split(" ")
    .map((x) => x[0])
    .slice(0, 2)
    .join("");
function Avatar({
  name,
  color = "mint",
  small = false,
}: {
  name: string;
  color?: string;
  small?: boolean;
}) {
  return (
    <span className={`avatar ${color} ${small ? "small" : ""}`}>
      {initials(name)}
    </span>
  );
}
export default function App() {
  const [businesses, setBusinesses] = useState<Business[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem("whatsassist-v1") || "null");
      return Array.isArray(v) && v.length === 2 ? v : initial();
    } catch {
      return initial();
    }
  });
  const [bi, setBi] = useState(0),
    [page, setPage] = useState("Inbox"),
    [selected, setSelected] = useState(""),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All"),
    [draft, setDraft] = useState(""),
    [sim, setSim] = useState(false),
    [simDraft, setSimDraft] = useState(""),
    [mobileThread, setMobileThread] = useState(false),
    [side, setSide] = useState(false),
    [toast, setToast] = useState(""),
    [modal, setModal] = useState<{
      kind: string;
      item?: Record<string, string>;
    } | null>(null);
  const [wide, setWide] = useState(
    () => window.matchMedia("(min-width: 1100px)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1100px)");
    const change = () => setWide(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const [saved, setSaved] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [fallback, setFallback] = useState({ id: "", reason: "" });
  useEffect(() => {
    fetch("/api/assistant")
      .then((r) => r.json())
      .then((v) => setConfigured(v.configured === true))
      .catch(() => setConfigured(false));
  }, []);
  const b = businesses[bi],
    active = b.chats.find((c) => c.id === selected) || b.chats[0];
  const busy = pendingIds.includes(active.id) ? active.id : "";
  const end = useRef<HTMLDivElement>(null),
    simEnd = useRef<HTMLDivElement>(null);
  const update = (fn: (b: Business) => Business) =>
    setBusinesses((bs) => bs.map((x, i) => (i === bi ? fn(x) : x)));
  useEffect(() => {
    try {
      localStorage.setItem("whatsassist-v1", JSON.stringify(businesses));
      setSaved(true);
    } catch {
      setSaved(false);
      setToast(
        "Could not save in this browser. Export a backup before leaving.",
      );
    }
  }, [businesses]);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
    simEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [active.id, active.messages.length, busy, sim, page, mobileThread]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!modal && (!sim || wide)) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>("[role=dialog]");
    const targets = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input,textarea,select",
        ) || [],
      );
    (
      dialog?.querySelector<HTMLElement>("input, textarea") ?? targets()[0]
    )?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = targets();
      const first = items[0],
        last = items.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      previous?.focus();
    };
  }, [sim, modal, wide]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModal(null);
        setSim(false);
        setSide(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const editChat = (fn: (c: Chat) => Chat) =>
    update((x) => ({
      ...x,
      chats: x.chats.map((c) => (c.id === active.id ? fn(c) : c)),
    }));
  const openChat = (c: Chat) => {
    if (page !== "Inbox") setQuery("");
    setSelected(c.id);
    setFilter("All");
    setDraft("");
    setSimDraft("");
    setMobileThread(true);
    update((x) => ({
      ...x,
      chats: x.chats.map((z) => (z.id === c.id ? { ...z, unread: 0 } : z)),
    }));
  };
  const send = async (text: string, customer = false) => {
    if (customer && busy) return;
    if (!text.trim()) return;
    const m: Message = {
      id: uid(),
      text: text.trim(),
      role: customer ? "customer" : "owner",
      time: now(),
    };
    const started = performance.now();
    const local = reply(m.text, b, active);
    const useAI =
      customer &&
      b.assistant &&
      !active.manual &&
      configured &&
      !active.pending &&
      local.pending === undefined &&
      !/^(hi|hello|hey|salam)[.!]?$/i.test(m.text);
    const append = (answer?: string, failed = false) => {
      update((x) => {
        const c = x.chats.find((z) => z.id === active.id);
        if (!c) return x;
        if (
          answer &&
          (c.manual ||
            !x.assistant ||
            c.status === "resolved" ||
            c.messages.at(-1)?.id !== m.id)
        )
          return x;
        const r: ReturnType<typeof reply> | null =
          customer && x.assistant && !c.manual
            ? answer
              ? answer === "BOOK_VISIT"
                ? reply("book a visit", x, c)
                : { text: answer }
              : useAI
                ? null
                : reply(m.text, x, c)
            : null;
        const messages = [
          ...c.messages,
          ...(answer ? [] : [m]),
          ...(r
            ? [
                {
                  id: uid(),
                  text: r.text,
                  responseMs: answer
                    ? Math.round(performance.now() - started)
                    : undefined,
                  source: (failed
                    ? "Fallback"
                    : r.pending !== undefined
                      ? "Booking"
                      : answer
                        ? "Gemini"
                        : "Saved reply") as Message["source"],
                  role: "assistant" as const,
                  time: now(),
                },
              ]
            : []),
        ];
        let appointments = x.appointments;
        if (r?.book && r.visitDate) {
          appointments = [
            ...appointments,
            {
              id: uid(),
              name: c.name,
              service: "Store visit",
              date: r.visitDate,
              time: "11:00",
            },
          ];
        }
        return {
          ...x,
          appointments,
          chats: [c, ...x.chats.filter((z) => z.id !== c.id)].map((z) =>
            z.id === c.id
              ? {
                  ...z,
                  messages,
                  status: "open",
                  manual: customer ? z.manual : true,
                  pending: r?.pending ?? false,
                  visitDate: r?.visitDate,
                }
              : z,
          ),
        };
      });
    };
    append();
    customer ? setSimDraft("") : setDraft("");
    if (useAI) {
      setPendingIds((ids) => [...ids, active.id]);
      setFallback({ id: "", reason: "" });
      try {
        append(await askGemini(m.text, b, active));
      } catch (e) {
        const reason =
          e instanceof Error &&
          ["Request limit reached", "Gemini rejected the request"].includes(
            e.message,
          )
            ? e.message
            : "Gemini unavailable";
        setFallback({ id: active.id, reason });
        append(local.text, true);
      } finally {
        setPendingIds((ids) => ids.filter((id) => id !== active.id));
      }
    }
  };
  const customers = b.chats.filter((c) =>
    (c.name + " " + c.phone).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const filtered = b.chats.filter(
    (c) =>
      (c.name + " " + c.phone + " " + c.messages.map((m) => m.text).join(" "))
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (filter === "All" ||
        (filter === "Unread" && c.unread > 0) ||
        (filter === "Resolved" && c.status === "resolved") ||
        (filter === "Assigned" && c.manual)),
  );
  const startTest = () => {
    setMobileThread(true);
    setSim(true);
    setPage("Inbox");
    setSide(false);
  };
  const saveItem = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const values = readFields(e.currentTarget);
    if (!values) return;
    const kind = modal!.kind;
    if (
      kind === "Appointments" &&
      !(new Date(values.date + "T" + values.time).getTime() > Date.now())
    ) {
      const field = e.currentTarget.elements.namedItem(
        "time",
      ) as HTMLInputElement;
      field.setCustomValidity("Choose a future date and time.");
      field.reportValidity();
      return;
    }
    const id = modal?.item?.id || uid();
    if (
      kind === "Products" &&
      (!Number.isSafeInteger(Number(values.stock)) ||
        !Number.isFinite(Number(values.price)))
    ) {
      setToast("Enter a valid price and whole stock quantity.");
      return;
    }
    if (kind === "Customer") {
      const name = values.name.trim(),
        phone = values.phone.trim();
      if (!name || phone.replace(/\D/g, "").length < 5) {
        setToast("Enter a name and at least five phone digits");
        return;
      }
      const existing = b.chats.find(
        (c) => c.phone.replace(/\D/g, "") === phone.replace(/\D/g, ""),
      );
      if (existing) {
        openChat(existing);
      } else {
        const chat: Chat = {
          id,
          name,
          phone,
          status: "open",
          manual: false,
          unread: 0,
          color: "mint",
          messages: [],
        };
        update((x) => ({ ...x, chats: [chat, ...x.chats] }));
        setSelected(id);
        setFilter("All");
        setDraft("");
        setSimDraft("");
      }
      setQuery("");
      setModal(null);
      startTest();
      return;
    }
    if (
      kind === "Appointments" &&
      b.appointments.some(
        (a) => a.id !== id && a.date === values.date && a.time === values.time,
      )
    ) {
      window.alert("That time is already booked. Choose another time.");
      return;
    }
    update((x) => {
      if (kind === "Products") {
        const item = {
          id,
          name: values.name,
          price: values.price,
          stock: values.stock,
          description: values.description,
        };
        return {
          ...x,
          products: modal?.item
            ? x.products.map((p) => (p.id === id ? item : p))
            : [...x.products, item],
        };
      }
      if (kind === "Knowledge base") {
        const item = { id, question: values.question, answer: values.answer };
        return {
          ...x,
          faqs: modal?.item
            ? x.faqs.map((p) => (p.id === id ? item : p))
            : [...x.faqs, item],
        };
      }
      const item = {
        id,
        name: values.name,
        service: values.service,
        date: values.date,
        time: values.time,
      };
      return {
        ...x,
        appointments: modal?.item
          ? x.appointments.map((p) => (p.id === id ? item : p))
          : [...x.appointments, item],
      };
    });
    setModal(null);
    setToast("Saved successfully");
  };
  const remove = (kind: string, id: string) => {
    update((x) => ({
      ...x,
      products:
        kind === "Products"
          ? x.products.filter((p) => p.id !== id)
          : x.products,
      faqs:
        kind === "Knowledge base" ? x.faqs.filter((p) => p.id !== id) : x.faqs,
      appointments:
        kind === "Appointments"
          ? x.appointments.filter((p) => p.id !== id)
          : x.appointments,
    }));
    setToast("Item deleted");
  };
  const bubbles = (messages: Message[], customerView = false) =>
    messages.map((m) => (
      <div
        className={`message ${(m.role === "customer") !== customerView ? "incoming" : "outgoing"}`}
        key={m.id}
      >
        {m.role !== "customer" && (
          <span className="message-sender">
            {m.role === "assistant" ? (
              <Sparkles size={12} />
            ) : (
              <Headphones size={12} />
            )}{" "}
            {m.role === "assistant"
              ? m.source || "WhatsAssist"
              : customerView
                ? b.name
                : "You"}
          </span>
        )}
        <p dir="auto">{m.text}</p>
        <span className="message-time">
          {m.responseMs !== undefined && (
            <span title="Time from sending the message to receiving the reply">
              {(m.responseMs / 1000).toFixed(1)}s ·{" "}
            </span>
          )}
          {m.time}
          {(m.role === "customer") === customerView && <CheckCheck size={14} />}
        </span>
      </div>
    ));
  return (
    <div className={sim && wide ? "app presenting" : "app"}>
      <aside className={`sidebar ${side ? "show" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setPage("Inbox");
            setSide(false);
          }}
        >
          <span className="brand-mark">
            <MessageCircle size={25} strokeWidth={2.5} />
            <i />
          </span>
          WhatsAssist<span className="brand-dot">.</span>
        </a>
        <div className="business-switch">
          <span className="store-icon">
            <Store size={20} />
          </span>
          <div>
            <strong>{b.name}</strong>
            <span>{b.category}</span>
          </div>
          <ChevronDown size={15} />
          <select
            aria-label="Select business"
            value={bi}
            onChange={(e) => {
              setBi(+e.target.value);
              setFilter("All");
              setSide(false);
              setSelected("");
              setMobileThread(false);
              setQuery("");
              setSim(false);
              setDraft("");
              setSimDraft("");
            }}
          >
            <option value="0">{businesses[0].name}</option>
            <option value="1">{businesses[1].name}</option>
          </select>
        </div>
        <div className="workspace-label">Workspace</div>
        <nav>
          {nav.map(([name, Icon], i) => (
            <button
              key={name}
              className={`nav-item ${page === name ? "active" : ""} ${i === 6 ? "separated" : ""}`}
              onClick={() => {
                setPage(name);
                setQuery("");
                setSide(false);
              }}
            >
              <Icon size={19} />
              <span>{name}</span>
              {name === "Inbox" && (
                <span className="nav-count">
                  {b.chats.filter((c) => c.status === "open").length}
                </span>
              )}
              {name === "Assistant" && (
                <span className={`tiny-dot ${b.assistant ? "" : "off"}`} />
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="owner">
            <Avatar name="Tahir Mahmood" color="peach" small />
            <div>
              <strong>Tahir Mahmood</strong>
              <span>Business owner</span>
            </div>
            <button
              className="icon-btn"
              aria-label="Owner settings"
              onClick={() => {
                setPage("Settings");
                setSide(false);
              }}
            >
              <Settings size={17} />
            </button>
          </div>
        </div>
      </aside>
      {side && (
        <button
          className="sidebar-shade"
          aria-label="Close navigation"
          onClick={() => setSide(false)}
        />
      )}
      <main>
        <header className="topbar">
          <div className="page-title">
            <button
              className="icon-btn menu"
              aria-label="Open navigation"
              onClick={() => setSide(true)}
            >
              <Menu size={21} />
            </button>
            <h1>{page}</h1>
            <span className="live-badge">
              <span />
              {configured ? "Gemini configured" : "Simulator"}
            </span>
          </div>
          <div className="top-actions">
            <span className="connected">
              <span className="tiny-dot" />
              {saved ? "Saved in this browser" : "Unsaved changes"}
            </span>
            <button className="primary" onClick={startTest}>
              <FlaskConical size={16} />
              Test chat
              <ArrowUpRight size={15} />
            </button>
          </div>
        </header>
        {page === "Inbox" ? (
          <div className={`inbox ${mobileThread ? "thread-open" : ""}`}>
            <section className="conversations">
              <div className="list-heading">
                <div>
                  <h2>
                    Messages <span>{b.chats.length}</span>
                  </h2>
                  <p>Customer conversations</p>
                </div>
                <button
                  className="icon-btn"
                  title="New customer"
                  aria-label="New customer"
                  onClick={() => setModal({ kind: "Customer" })}
                >
                  <Plus size={20} />
                </button>
              </div>
              <label className="search">
                <Search size={17} />
                <input
                  placeholder="Search conversations"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="filters">
                {["All", "Unread", "Assigned", "Resolved"].map((f) => (
                  <button
                    className={filter === f ? "selected" : ""}
                    key={f}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                    {f === "Unread" && (
                      <span>{b.chats.filter((c) => c.unread).length}</span>
                    )}
                  </button>
                ))}
              </div>
              <div className="chat-list">
                {filtered.map((c) => (
                  <button
                    key={c.id}
                    className={`chat-row ${active.id === c.id ? "selected" : ""}`}
                    onClick={() => openChat(c)}
                  >
                    <Avatar name={c.name} color={c.color} />
                    <div className="chat-preview">
                      <div>
                        <strong>{c.name}</strong>
                        <time>{c.messages.at(-1)?.time}</time>
                      </div>
                      <p>
                        {c.messages.at(-1)?.role !== "customer" && (
                          <CheckCheck size={14} />
                        )}{" "}
                        {c.messages.at(-1)?.text}
                      </p>
                      <div className="chat-meta">
                        <span>
                          {c.status === "resolved" ? (
                            <>
                              <Check size={11} />
                              Resolved
                            </>
                          ) : c.manual ? (
                            <>
                              <Headphones size={11} />
                              Assigned to you
                            </>
                          ) : (
                            <>
                              <Sparkles size={11} />
                              Assistant
                            </>
                          )}
                        </span>
                        {c.unread > 0 && <b>{c.unread}</b>}
                      </div>
                    </div>
                  </button>
                ))}
                {!filtered.length && (
                  <div className="empty">
                    No conversations found.
                    <br />
                    Try another search or filter.
                  </div>
                )}
              </div>
              <div className="list-footer">
                <ShieldCheck size={14} />
                Your conversations stay on this device
              </div>
            </section>
            <section className="thread">
              <header className="thread-header">
                <button
                  className="icon-btn back"
                  aria-label="Back to conversations"
                  onClick={() => setMobileThread(false)}
                >
                  <ChevronLeft size={22} />
                </button>
                <Avatar name={active.name} color={active.color} />
                <div className="contact">
                  <strong>{active.name}</strong>
                  <span>
                    {active.phone}
                    <i />
                    Customer
                  </span>
                </div>
                <div className="thread-actions">
                  <button
                    className={active.manual ? "takeover engaged" : "takeover"}
                    onClick={() =>
                      editChat((c) => ({
                        ...c,
                        manual: !c.manual,
                        pending: false,
                        visitDate: undefined,
                      }))
                    }
                  >
                    <Headphones size={15} />
                    {active.manual ? "Return to assistant" : "Take over"}
                  </button>
                  <button
                    className="icon-btn resolve"
                    aria-label={
                      active.status === "resolved"
                        ? "Reopen conversation"
                        : "Resolve conversation"
                    }
                    title={
                      active.status === "resolved"
                        ? "Reopen conversation"
                        : "Resolve conversation"
                    }
                    onClick={() => {
                      editChat((c) => ({
                        ...c,
                        status: c.status === "resolved" ? "open" : "resolved",
                        pending: false,
                        visitDate: undefined,
                      }));
                      setToast(
                        active.status === "resolved"
                          ? "Conversation reopened"
                          : "Conversation resolved",
                      );
                    }}
                  >
                    <Check size={19} />
                  </button>
                </div>
              </header>
              <div className="conversation-status">
                <span className="tiny-dot" />
                {active.status === "resolved"
                  ? "Conversation resolved"
                  : active.manual
                    ? "You’re managing this conversation"
                    : b.assistant
                      ? "Your assistant is taking care of this conversation"
                      : "Assistant paused — manual replies enabled"}
                <span className="status-info">
                  {active.manual ? "Human touch" : "Always here to help"}
                </span>
              </div>
              <div
                className="message-area"
                role="log"
                aria-label="Owner conversation"
                aria-live="polite"
              >
                <div className="start-note">
                  <ShieldCheck size={13} />
                  Conversation with {b.name}
                </div>
                {bubbles(active.messages)}
                {busy && (
                  <p className="reply-progress" role="status">
                    <Sparkles size={14} />
                    Gemini is writing a reply…
                  </p>
                )}
                <div ref={end} />
              </div>
              <div className="composer-wrap">
                <form
                  className="composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    send(draft);
                  }}
                >
                  <input
                    dir="auto"
                    aria-label="Reply to customer"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      active.manual
                        ? "Write your reply…"
                        : "Jump in with a personal reply…"
                    }
                  />
                  <button
                    className="send-btn"
                    disabled={!draft.trim()}
                    aria-label="Send reply"
                  >
                    <Send size={18} />
                  </button>
                </form>
                <div className="composer-note">
                  <span>
                    <Sparkles size={12} />
                    {active.manual
                      ? "You’re in control. Return to assistant anytime."
                      : "Sending a reply will take over this conversation."}
                  </span>
                  <span>Enter to send</span>
                </div>
              </div>
            </section>
          </div>
        ) : (
          <div className="content-page">
            {page === "Overview" ? (
              <>
                <div className="page-intro">
                  <span className="eyebrow">Your business, at a glance</span>
                  <h2>{b.name}</h2>
                  <p>
                    {b.chats.filter((c) => c.unread).length} unread
                    conversations · Automatic replies{" "}
                    {b.assistant ? "on" : "off"}
                  </p>
                </div>
                <div className="stats">
                  {[
                    ["Conversations", b.chats.length, MessageCircle],
                    [
                      "Assigned to you",
                      b.chats.filter((c) => c.manual && c.status === "open")
                        .length,
                      Headphones,
                    ],
                    [
                      "Resolved",
                      b.chats.filter((c) => c.status === "resolved").length,
                      CheckCheck,
                    ],
                    ["Appointments", b.appointments.length, CalendarDays],
                  ].map(([label, value, Icon]) => {
                    const I = Icon as typeof MessageCircle;
                    return (
                      <div className="stat" key={String(label)}>
                        <I size={21} />
                        <strong>{String(value)}</strong>
                        <span>{String(label)}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="overview-grid">
                  <section className="panel">
                    <h3>Recent conversations</h3>
                    {b.chats.slice(0, 5).map((c) => (
                      <button
                        className="customer-line"
                        key={c.id}
                        onClick={() => {
                          setPage("Inbox");
                          setSide(false);
                          openChat(c);
                        }}
                      >
                        <Avatar name={c.name} color={c.color} small />
                        <div>
                          <strong>{c.name}</strong>
                          <span>{c.messages.at(-1)?.text}</span>
                        </div>
                        <ArrowRight size={17} />
                      </button>
                    ))}
                  </section>
                  <section className="welcome-panel">
                    <Leaf size={35} />
                    <h2>What can your assistant answer?</h2>
                    <p>
                      Your assistant has {b.faqs.length} saved answers and{" "}
                      {b.products.length} products. Try asking about prices or
                      delivery.
                    </p>
                    <button
                      className="primary"
                      onClick={() => setPage("Knowledge base")}
                    >
                      Build your knowledge base <ArrowRight size={16} />
                    </button>
                    <button className="text-button" onClick={startTest}>
                      Try a customer conversation
                    </button>
                  </section>
                </div>
              </>
            ) : null}
            {page === "Customers" ? (
              <>
                <div className="section-title">
                  <div>
                    <h2>Customer directory</h2>
                    <p>Start a conversation or open a customer’s history.</p>
                  </div>
                  <button
                    className="primary"
                    onClick={() => setModal({ kind: "Customer" })}
                  >
                    <Plus size={16} />
                    Add customer
                  </button>
                </div>
                <label className="search wide">
                  <Search size={17} />
                  <input
                    placeholder="Search customers"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                <div className="panel">
                  {!customers.length && (
                    <p className="empty">
                      No matching customers. Try a different name or phone
                      number.
                    </p>
                  )}
                  {customers.map((c) => (
                    <button
                      className="customer-line"
                      key={c.id}
                      onClick={() => {
                        setPage("Inbox");
                        setSide(false);
                        openChat(c);
                      }}
                    >
                      <Avatar name={c.name} color={c.color} />
                      <div>
                        <strong>{c.name}</strong>
                        <span>{c.phone}</span>
                      </div>
                      <span className="pill">{c.messages.length} messages</span>
                      <ArrowRight size={18} />
                    </button>
                  ))}
                </div>
              </>
            ) : null}
            {["Products", "Appointments", "Knowledge base"].includes(page) ? (
              <>
                <div className="section-title">
                  <div>
                    <h2>
                      {page === "Products"
                        ? "Your collection"
                        : page === "Appointments"
                          ? "Scheduled visits"
                          : "Frequently asked questions"}
                    </h2>
                    <p>
                      {page === "Products"
                        ? "Products and prices your assistant can share."
                        : page === "Appointments"
                          ? "Visits booked by you and your assistant."
                          : "Teach your assistant the things your customers ask most."}
                    </p>
                  </div>
                  <button
                    className="primary"
                    onClick={() => setModal({ kind: page })}
                  >
                    <Plus size={17} />
                    Add{" "}
                    {page === "Products"
                      ? "product"
                      : page === "Appointments"
                        ? "appointment"
                        : "answer"}
                  </button>
                </div>
                <div
                  className={
                    page === "Products" ? "product-grid" : "record-list"
                  }
                >
                  {(page === "Products"
                    ? b.products
                    : page === "Knowledge base"
                      ? b.faqs
                      : b.appointments
                  ).map((item) => {
                    const v = item as unknown as Record<string, string>;
                    return (
                      <article className="record" key={item.id}>
                        {page === "Products" && (
                          <div className="product-art">
                            <Leaf size={40} strokeWidth={1} />
                            <span>
                              {v.name.split(" ").slice(0, 2).join(" ")}
                            </span>
                          </div>
                        )}
                        <div className="record-body">
                          <div className="record-top">
                            <h3>{v.question || v.name}</h3>
                            <div>
                              <button
                                className="icon-btn"
                                aria-label={`Edit ${v.name || v.question}`}
                                onClick={() =>
                                  setModal({ kind: page, item: v })
                                }
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                className="icon-btn danger"
                                aria-label={`Delete ${v.name || v.question}`}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      "Delete " + (v.name || v.question) + "?",
                                    )
                                  )
                                    remove(page, item.id);
                                }}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                          <p>{v.description || v.answer || v.service}</p>
                          {v.price && (
                            <strong className="price">
                              Rs. {Number(v.price).toLocaleString()} ·{" "}
                              {Number(v.stock)
                                ? v.stock + " available"
                                : "Out of stock"}
                            </strong>
                          )}
                          {v.date && (
                            <span className="pill">
                              <CalendarDays size={14} />
                              {v.date} at {v.time}
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
                {page === "Appointments" && !b.appointments.length && (
                  <div className="empty panel">
                    <CalendarDays size={36} />
                    <h3>Your next visit starts here</h3>
                    <p>
                      Add an appointment, or ask to book a visit in Test chat.
                    </p>
                    <button className="primary" onClick={startTest}>
                      Try booking a visit
                    </button>
                  </div>
                )}
                <div className="subtle-note">
                  <ShieldCheck size={15} />
                  Changes are saved automatically for {b.name}.
                </div>
              </>
            ) : null}
            {page === "Assistant" || page === "Settings" ? (
              <>
                <div className="section-title">
                  <div>
                    <h2>
                      {page === "Assistant"
                        ? "Reply settings"
                        : "Business details"}
                    </h2>
                    <p>
                      {page === "Assistant"
                        ? "Simple, thoughtful replies. You’re always in control."
                        : "Manage the details of your business workspace."}
                    </p>
                  </div>
                </div>
                <form
                  className="settings-panel panel"
                  onInput={clearError}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fields = readFields(e.currentTarget);
                    if (!fields) return;
                    update((x) =>
                      page === "Assistant"
                        ? { ...x, greeting: fields.greeting }
                        : {
                            ...x,
                            name: fields.name,
                            greeting:
                              x.greeting === defaultGreeting(x.name)
                                ? defaultGreeting(fields.name)
                                : x.greeting,
                            email: fields.email,
                            hours: fields.hours,
                            faqs: x.faqs.map((q) =>
                              q.question === "What are your opening hours?"
                                ? { ...q, answer: fields.hours }
                                : q,
                            ),
                          },
                    );
                    setToast("Changes saved");
                  }}
                >
                  {page === "Assistant" ? (
                    <>
                      <div className="toggle-row">
                        <div>
                          <h3>Automatic replies</h3>
                          <p>
                            Answer customers using your products and knowledge
                            base.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={b.assistant}
                          aria-label="Automatic replies"
                          className={`toggle ${b.assistant ? "on" : ""}`}
                          onClick={() =>
                            update((x) => ({
                              ...x,
                              assistant: !x.assistant,
                              chats: x.chats.map((c) => ({
                                ...c,
                                pending: false,
                                visitDate: undefined,
                              })),
                            }))
                          }
                        >
                          <span />
                        </button>
                      </div>
                      <label>
                        Welcome message
                        <textarea
                          key={bi}
                          name="greeting"
                          defaultValue={b.greeting}
                          required
                          rows={4}
                        />
                      </label>
                      <div className="info-box">
                        <Sparkles size={20} />
                        <p>
                          {configured
                            ? "Gemini is configured. Customer questions, recent messages, products and FAQs may be sent to Google."
                            : "Using saved answers. To enable Gemini, set GEMINI_API_KEY in Vercel and redeploy."}{" "}
                          Bookings always require confirmation.
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <label>
                        Business name
                        <input
                          key={`name${bi}`}
                          name="name"
                          defaultValue={b.name}
                          required
                        />
                      </label>
                      <label>
                        Contact email
                        <input
                          key={`email${bi}`}
                          name="email"
                          type="email"
                          defaultValue={b.email}
                          required
                        />
                      </label>
                      <label>
                        Business hours
                        <input
                          key={`hours${bi}`}
                          name="hours"
                          defaultValue={b.hours}
                          required
                        />
                      </label>
                      <div className="info-box">
                        <ShieldCheck size={20} />
                        <p>
                          {saved
                            ? "Changes are saved in this browser."
                            : "Changes are not saved. Export a backup before leaving."}{" "}
                          Use fictional customer details for testing. Each
                          business has its own inbox.
                        </p>
                      </div>
                    </>
                  )}
                  <button className="primary" type="submit">
                    Save changes <Check size={16} />
                  </button>
                </form>
                {page === "Settings" && (
                  <Backup
                    business={b}
                    restore={(value) => {
                      try {
                        const next = businesses.map((x, i) =>
                          i === bi ? value : x,
                        );
                        localStorage.setItem(
                          "whatsassist-v1",
                          JSON.stringify(next),
                        );
                        setBusinesses(next);
                        setSelected("");
                        setQuery("");
                        setDraft("");
                        setSimDraft("");
                        setFilter("All");
                        setPage("Inbox");
                        setMobileThread(false);
                        setToast("Backup restored");
                      } catch {
                        setToast("Storage full. Backup could not be restored.");
                      }
                    }}
                  />
                )}
              </>
            ) : null}
          </div>
        )}
      </main>
      {sim && (
        <div
          className={wide ? "customer-dock" : "modal-backdrop"}
          onClick={() => {
            if (!wide) setSim(false);
          }}
        >
          <section
            className="simulator"
            role={wide ? "region" : "dialog"}
            aria-modal={wide ? undefined : true}
            aria-label="Customer simulator"
            onClick={(e) => e.stopPropagation()}
          >
            <header>
              <span className="brand-mark">
                <MessageCircle size={23} />
              </span>
              <div>
                <h2>Customer chat</h2>
                <p>
                  {b.name} · Chatting as {active.name}
                </p>
              </div>
              <button
                className="icon-btn"
                aria-label="Close simulator"
                onClick={() => setSim(false)}
              >
                <X size={20} />
              </button>
            </header>
            <div className="sim-notice">
              <FlaskConical size={14} />
              {configured
                ? fallback.id === active.id &&
                  active.messages.at(-1)?.source === "Fallback"
                  ? fallback.reason + " · Using saved answers"
                  : "Gemini · Recent messages and business details may be sent to Google"
                : "Simulator · Replies use your products and FAQs"}
            </div>
            <div
              className="sim-messages"
              role="log"
              aria-live="polite"
              aria-label="Customer conversation"
            >
              {!active.messages.length && (
                <p className="empty">
                  Type your first question or choose a suggestion below.
                </p>
              )}
              {bubbles(active.messages, true)}
              {busy === active.id && <p role="status">Writing a reply…</p>}
              <div ref={simEnd} />
            </div>
            {!active.manual && b.assistant && (
              <div className="suggestions">
                {(active.pending
                  ? ["Confirm", "Cancel"]
                  : ["Show me your products", "Do you deliver?", "Book a visit"]
                ).map((s) => (
                  <button
                    disabled={!!busy}
                    key={s}
                    onClick={() => send(s, true)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {(active.manual || !b.assistant) && (
              <div className="manual-note">
                Automatic replies paused. Reply from the inbox.
              </div>
            )}
            <form
              className="sim-form"
              onSubmit={(e) => {
                e.preventDefault();
                send(simDraft, true);
              }}
            >
              <input
                autoFocus
                maxLength={1200}
                dir="auto"
                aria-label="Customer message"
                placeholder="Type as a customer…"
                value={simDraft}
                onChange={(e) => setSimDraft(e.target.value)}
              />
              <button
                className="send-btn"
                aria-label="Send customer message"
                disabled={!!busy || !simDraft.trim()}
              >
                <Send size={18} />
              </button>
            </form>
          </section>
        </div>
      )}
      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <section
            className="edit-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`${modal.item ? "Edit" : "Add"} ${modal.kind}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="section-title">
              <h2>
                {modal.item ? "Edit" : "Add"}{" "}
                {modal.kind === "Customer"
                  ? "customer"
                  : modal.kind === "Knowledge base"
                    ? "answer"
                    : modal.kind === "Products"
                      ? "product"
                      : "appointment"}
              </h2>
              <button
                className="icon-btn"
                aria-label="Close form"
                onClick={() => setModal(null)}
              >
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={saveItem}
              onInput={(e) => {
                clearError(e);
                const time = e.currentTarget.elements.namedItem(
                  "time",
                ) as HTMLInputElement | null;
                time?.setCustomValidity("");
              }}
            >
              {(modal.kind === "Customer"
                ? ["name", "phone"]
                : modal.kind === "Products"
                  ? ["name", "price", "stock", "description"]
                  : modal.kind === "Knowledge base"
                    ? ["question", "answer"]
                    : ["name", "service", "date", "time"]
              ).map((field, i) => (
                <label key={field}>
                  {field === "name" && modal.kind === "Appointments"
                    ? "Customer name"
                    : field[0].toUpperCase() + field.slice(1)}
                  {["description", "answer"].includes(field) ? (
                    <textarea
                      name={field}
                      defaultValue={modal.item?.[field] || ""}
                      required
                      rows={4}
                    />
                  ) : (
                    <input
                      autoFocus={i === 0}
                      name={field}
                      type={
                        ["price", "stock"].includes(field)
                          ? "number"
                          : ["date", "time"].includes(field)
                            ? field
                            : "text"
                      }
                      min={
                        field === "date"
                          ? localDate()
                          : ["price", "stock"].includes(field)
                            ? "0"
                            : undefined
                      }
                      step={field === "price" ? "0.01" : undefined}
                      defaultValue={modal.item?.[field] || ""}
                      required
                    />
                  )}
                </label>
              ))}
              <div className="form-actions">
                <button
                  className="secondary"
                  type="button"
                  onClick={() => setModal(null)}
                >
                  Cancel
                </button>
                <button className="primary" type="submit">
                  Save{" "}
                  {modal.kind === "Customer"
                    ? "customer"
                    : modal.kind === "Knowledge base"
                      ? "answer"
                      : modal.kind === "Products"
                        ? "product"
                        : "appointment"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCheck size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}
