export type Message = {
  id: string;
  role: "customer" | "assistant" | "owner";
  text: string;
  time: string;
  responseMs?: number;
  source?: "Gemini" | "Saved reply" | "Booking" | "Fallback";
};
export type Chat = {
  id: string;
  name: string;
  phone: string;
  color: string;
  messages: Message[];
  unread: number;
  status: "open" | "resolved";
  manual: boolean;
  pending?: boolean;
  visitDate?: string;
};
export type Product = {
  id: string;
  name: string;
  price: string;
  stock: string;
  description: string;
};
export type FAQ = { id: string; question: string; answer: string };
export type Appointment = {
  id: string;
  name: string;
  service: string;
  date: string;
  time: string;
};
export type Business = {
  name: string;
  category: string;
  products: Product[];
  faqs: FAQ[];
  appointments: Appointment[];
  chats: Chat[];
  assistant: boolean;
  greeting: string;
  hours: string;
  email: string;
};
export const uid = () => crypto.randomUUID();
export const now = () =>
  new Date().toLocaleTimeString("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
const msg = (role: Message["role"], text: string, time: string): Message => ({
  id: uid(),
  role,
  text,
  time,
});
export const defaultGreeting = (name: string) =>
  `Assalam o Alaikum! Welcome to ${name}. How can we help you today?`;
export function localDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function seed(name: string, category: string, second = false): Business {
  const products: Product[] = second
    ? [
        {
          id: uid(),
          name: "Signature facial",
          stock: "12",
          price: "4500",
          description: "A refreshing 60-minute facial, tailored to your skin.",
        },
        {
          id: uid(),
          name: "Haircut & styling",
          stock: "12",
          price: "2500",
          description: "Consultation, precision cut, and blow dry.",
        },
      ]
    : [
        {
          id: uid(),
          name: "Everyday linen kurta",
          stock: "12",
          price: "3200",
          description: "Breathable linen in sage, ivory, and sand. Sizes S–XL.",
        },
        {
          id: uid(),
          name: "Embroidered lawn suit",
          stock: "12",
          price: "6500",
          description: "Three-piece unstitched lawn with delicate embroidery.",
        },
        {
          id: uid(),
          name: "Classic cotton dupatta",
          stock: "12",
          price: "1800",
          description:
            "Soft cotton, made for everyday wear. Available in 6 colours.",
        },
      ];
  const names = [
    "Ayesha Khan",
    "Hamza Ahmed",
    "Fatima Ali",
    "Usman Malik",
    "Zainab Shah",
    "Bilal Hassan",
    "Sara Siddiqui",
  ];
  const previews = [
    "Perfect, thank you so much! 😊",
    "Do you deliver to Islamabad?",
    "Can I see the colours available?",
    "I’d like to book a visit tomorrow.",
    "Is cash on delivery available?",
    "Thank you! My order just arrived.",
    "What time do you close today?",
  ];
  const chats: Chat[] = names.map((n, i) => ({
    id: uid(),
    name: n,
    phone: `+92 3${i}0 456 ${1200 + i}`,
    color: ["rose", "blue", "purple", "amber", "mint", "peach", "blue"][i],
    unread: i === 1 ? 2 : i === 2 ? 1 : 0,
    status: i === 5 ? "resolved" : "open",
    manual: i === 3,
    messages: [
      msg(
        "customer",
        previews[i],
        [
          "10:42 AM",
          "10:38 AM",
          "10:25 AM",
          "10:12 AM",
          "9:54 AM",
          "9:41 AM",
          "9:30 AM",
        ][i],
      ),
    ],
  }));
  chats[0].messages = [
    msg(
      "customer",
      `Assalam o Alaikum! I was looking at your ${second ? "services" : "linen collection"}. Is it available?`,
      "10:35 AM",
    ),
    msg(
      "assistant",
      `Wa Alaikum Assalam, Ayesha! 🌿 Welcome to ${name}. Yes, our ${products[0].name.toLowerCase()} is available. ${products[0].description}`,
      "10:35 AM",
    ),
    msg(
      "customer",
      second
        ? "That sounds lovely! What is the price?"
        : "Lovely! How much is the sage kurta? And do you deliver to Lahore?",
      "10:37 AM",
    ),
    msg(
      "assistant",
      second
        ? `Our ${products[0].name.toLowerCase()} is Rs. ${Number(products[0].price).toLocaleString()}. I can also help you book a visit!`
        : "The Everyday linen kurta is Rs. 3,200. And yes, we deliver to Lahore! 🚚\n\nDelivery is Rs. 200 and usually takes 3–5 working days. Cash on delivery is available.",
      "10:37 AM",
    ),
    msg("customer", "Perfect, thank you so much! 😊", "10:42 AM"),
    msg(
      "assistant",
      "You’re most welcome, Ayesha! Happy to help whenever you need us. 💚",
      "10:42 AM",
    ),
  ];
  return {
    name,
    category,
    products,
    chats,
    faqs: [
      {
        id: uid(),
        question: "Do you deliver? What is the delivery cost?",
        answer:
          "We deliver across Pakistan for Rs. 200. Orders arrive in 3–5 working days.",
      },
      {
        id: uid(),
        question: "Do you offer cash on delivery?",
        answer: "Yes! Cash on delivery is available across Pakistan.",
      },
      {
        id: uid(),
        question: "What are your opening hours?",
        answer: "We’re open Monday to Saturday, 10 AM to 8 PM.",
      },
    ],
    appointments: [],
    assistant: true,
    greeting: defaultGreeting(name),
    hours: "Monday – Saturday, 10 AM – 8 PM",
    email: second ? "hello@noorstudio.pk" : "hello@almirah.pk",
  };
}
export function initial(): Business[] {
  return [
    seed("Almirah Boutique", "Clothing & lifestyle"),
    seed("Noor Studio", "Beauty & wellness", true),
  ];
}
export function reply(
  text: string,
  b: Business,
  c: Chat,
): { text: string; pending?: boolean; book?: boolean; visitDate?: string } {
  const t = text.trim().toLowerCase();
  const tomorrow = localDate(1);
  if (c.pending && c.visitDate && c.visitDate !== tomorrow)
    return {
      text: "That time offer has expired. Please request a new visit.",
      pending: false,
    };
  const occupied = b.appointments.some(
    (a) => a.date === tomorrow && a.time === "11:00",
  );
  if (c.pending && /^(cancel|no|do not confirm|don't confirm)[.!]?$/.test(t))
    return { text: "Your request has been cancelled.", pending: false };
  const wantsVisit =
    /\b(book|schedule|arrange)\b.*\b(visit|appointment|slot)\b|^(appointment|visit|book)[.!?]?$/.test(
      t,
    ) && !/\b(cancel|don't|not|reschedule)\b/.test(t);
  if (occupied && (c.pending || wantsVisit))
    return {
      text: "Tomorrow at 11 AM is booked. Please ask our team for another time.",
      pending: false,
    };

  if (c.pending && /^(yes|confirm|okay|ok)[.!]?$/.test(t))
    return {
      text: "You’re booked for tomorrow at 11:00 AM! We look forward to welcoming you.",
      book: true,
      visitDate: tomorrow,
      pending: false,
    };
  if (/\b(cancel|no)\b/.test(t) && c.pending)
    return {
      text: "No problem, your booking request has been cancelled. Let me know when another time works.",
      pending: false,
    };
  if (wantsVisit)
    return {
      text: "I can arrange a visit for tomorrow at 11:00 AM. Reply “confirm” to book this time, or “cancel” to skip.",
      pending: true,
      visitDate: tomorrow,
    };
  if (c.pending)
    return {
      text: "Reply Confirm to book the offered time or Cancel to skip it.",
      pending: true,
      visitDate: tomorrow,
    };
  if (/^(hi|hello|hey|salam)[.!]?$/.test(t)) return { text: b.greeting };
  const faq = b.faqs.find((f) => f.question.trim().toLowerCase() === t);
  if (faq) return { text: faq.answer };
  if (/opening hours|working hours|what time do you/.test(t))
    return { text: b.hours };
  const p =
    b.products.find(
      (p) => p.name.trim() && t.includes(p.name.trim().toLowerCase()),
    ) ??
    b.products.find((p) =>
      p.name
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .some((w) => w.length > 3 && t.includes(w)),
    );
  if (p && !Number(p.stock)) return { text: p.name + " is out of stock." };
  if (p)
    return {
      text: `${p.name} is Rs. ${Number(p.price).toLocaleString()}. ${p.description} ${p.stock} available.`,
    };
  if (!b.products.length && /price|product|collection|service|catalog/.test(t))
    return {
      text: "No items are listed yet. Our team can help with availability.",
    };
  if (/price|product|collection|service|catalog/.test(t))
    return {
      text:
        "Our catalog:\n\n" +
        b.products
          .map(
            (p) =>
              `${p.name} — Rs. ${Number(p.price).toLocaleString()} — ${Number(p.stock) ? p.stock + " available" : "Out of stock"}\n${p.description}`,
          )
          .join("\n\n"),
    };
  const stop = [
    "what",
    "your",
    "does",
    "have",
    "with",
    "this",
    "that",
    "offer",
    "cost",
  ];
  const words = t.split(/\W+/).filter((w) => w.length > 3 && !stop.includes(w));
  const ranked = b.faqs
    .map((f) => ({
      f,
      score: words.filter((w) =>
        (f.question + " " + f.answer).toLowerCase().includes(w),
      ).length,
    }))
    .sort((a, z) => z.score - a.score);
  if (ranked[0]?.score) return { text: ranked[0].f.answer };
  if (/hello|salam|hi\b|hey/.test(t)) return { text: b.greeting };
  if (/thank/.test(t))
    return {
      text: "You’re very welcome! 💚 Let us know if there’s anything else we can help with.",
    };
  return {
    text: "Thanks for reaching out! I can help with our products and prices, delivery, opening hours, or booking a visit. For anything else, our team can take over right here.",
  };
}
