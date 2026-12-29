"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import Icon, { type IconName } from "./Icon";
import { getMyStickers, saveCustomSticker, deleteCustomSticker, getUploadUrl, type CustomSticker } from "@/lib/api";
import { useToast } from "./ToastProvider";

interface EmojiEntry {
  e: string;
  k: string;
}

interface EmojiCategory {
  id: string;
  label: string;
  icon: IconName;
  items: EmojiEntry[];
}

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: "faces",
    label: "Visages",
    icon: "smile",
    items: [
      { e: "😀", k: "sourire joie heureux" },
      { e: "😄", k: "rire sourire content" },
      { e: "😁", k: "grand sourire dents" },
      { e: "😂", k: "rire larmes mdr lol" },
      { e: "🤣", k: "mort de rire rouler" },
      { e: "😊", k: "sourire doux timide" },
      { e: "😇", k: "ange sage" },
      { e: "🙂", k: "leger sourire" },
      { e: "😉", k: "clin oeil complice" },
      { e: "😌", k: "soulage calme serein" },
      { e: "😍", k: "amour yeux coeur adore" },
      { e: "🥰", k: "tendresse amoureux coeurs" },
      { e: "😘", k: "bisou baiser" },
      { e: "😋", k: "miam delicieux" },
      { e: "😎", k: "cool lunettes classe" },
      { e: "🤩", k: "etoiles impressionne waouh" },
      { e: "🥳", k: "fete anniversaire bravo" },
      { e: "😏", k: "malin sourire coin" },
      { e: "🤔", k: "reflexion penser hmm" },
      { e: "🫡", k: "salut respect chef recu" },
      { e: "🤫", k: "chut secret silence" },
      { e: "🤭", k: "oups rire discret" },
      { e: "🤗", k: "calin bienvenue" },
      { e: "😴", k: "dormir sommeil fatigue nuit" },
      { e: "🥱", k: "bailler fatigue" },
      { e: "😮", k: "surpris oh" },
      { e: "😲", k: "etonne choc" },
      { e: "😳", k: "gene rougir" },
      { e: "🥺", k: "s il te plait attendri" },
      { e: "😢", k: "triste larme pleurer" },
      { e: "😭", k: "pleurer beaucoup sanglots" },
      { e: "😤", k: "determine souffle" },
      { e: "😠", k: "faché colere" },
      { e: "🤯", k: "esprit explose incroyable" },
      { e: "😅", k: "ouf sueur gene" },
      { e: "🙄", k: "yeux ciel serieux" },
      { e: "😬", k: "grimace oups" },
      { e: "🫠", k: "fondre chaleur" },
      { e: "🤓", k: "intello lunettes" },
      { e: "🤠", k: "chapeau sourire cool" },
    ],
  },
  {
    id: "gestures",
    label: "Gestes",
    icon: "users",
    items: [
      { e: "👍", k: "pouce ok bien valide super" },
      { e: "👎", k: "pouce bas non" },
      { e: "👏", k: "applaudir bravo" },
      { e: "🙌", k: "mains haut victoire hourra" },
      { e: "🙏", k: "merci priere svp pardon" },
      { e: "🤝", k: "poignee main accord deal" },
      { e: "👋", k: "salut bonjour au revoir coucou" },
      { e: "👌", k: "parfait ok nickel" },
      { e: "✌️", k: "paix victoire deux" },
      { e: "🤞", k: "croiser doigts chance" },
      { e: "🫶", k: "mains coeur merci amour" },
      { e: "💪", k: "force muscle courage" },
      { e: "✍️", k: "ecrire noter" },
      { e: "👀", k: "yeux regarder voir" },
      { e: "🫡", k: "compris respect" },
      { e: "☝️", k: "un attention idee" },
      { e: "👆", k: "haut dessus" },
      { e: "👇", k: "bas dessous" },
      { e: "👉", k: "droite voir" },
      { e: "👈", k: "gauche" },
      { e: "✋", k: "main stop" },
      { e: "🤜", k: "poing check" },
      { e: "🤛", k: "poing check" },
      { e: "🫂", k: "etreinte calin soutien" },
    ],
  },
  {
    id: "hearts",
    label: "Symboles",
    icon: "heart",
    items: [
      { e: "❤️", k: "coeur rouge amour" },
      { e: "🧡", k: "coeur orange" },
      { e: "💛", k: "coeur jaune or" },
      { e: "💚", k: "coeur vert" },
      { e: "💙", k: "coeur bleu" },
      { e: "💜", k: "coeur violet" },
      { e: "🤍", k: "coeur blanc pur" },
      { e: "🖤", k: "coeur noir" },
      { e: "💖", k: "coeur etincelles" },
      { e: "💝", k: "coeur cadeau" },
      { e: "💔", k: "coeur brise" },
      { e: "❤️‍🔥", k: "coeur feu passion" },
      { e: "🔥", k: "feu chaud top flamme" },
      { e: "✨", k: "etincelles magie propre" },
      { e: "⭐", k: "etoile favori" },
      { e: "🌟", k: "etoile brillante" },
      { e: "💯", k: "cent parfait vrai" },
      { e: "✅", k: "valide fait ok coche" },
      { e: "❌", k: "croix non erreur" },
      { e: "⚡", k: "eclair rapide energie" },
      { e: "💡", k: "idee ampoule astuce" },
      { e: "💬", k: "bulle message discuter" },
      { e: "💭", k: "pensee reve" },
      { e: "🎯", k: "cible objectif precis" },
    ],
  },
  {
    id: "celebration",
    label: "Activités",
    icon: "award",
    items: [
      { e: "🎉", k: "fete confettis bravo felicitation" },
      { e: "🎊", k: "fete celebration" },
      { e: "🏆", k: "trophee champion victoire" },
      { e: "🥇", k: "medaille or premier" },
      { e: "👑", k: "couronne roi royal" },
      { e: "🎁", k: "cadeau surprise" },
      { e: "🎂", k: "gateau anniversaire" },
      { e: "☕", k: "cafe the pause matin" },
      { e: "🍵", k: "the infusion calme" },
      { e: "🍕", k: "pizza repas" },
      { e: "🍔", k: "burger repas" },
      { e: "🍰", k: "dessert patisserie" },
      { e: "🥂", k: "trinquer sante celebration" },
      { e: "🎵", k: "musique note" },
      { e: "🎧", k: "casque ecouter musique" },
      { e: "🎮", k: "jeu manette jouer" },
      { e: "🎲", k: "de jeu hasard" },
      { e: "⚽", k: "football sport ballon" },
      { e: "🏀", k: "basket sport" },
      { e: "🚀", k: "fusee lancement rapide" },
    ],
  },
  {
    id: "nature",
    label: "Nature & Objets",
    icon: "globe",
    items: [
      { e: "☀️", k: "soleil jour beau temps" },
      { e: "🌙", k: "lune nuit soir calme" },
      { e: "🌈", k: "arc en ciel espoir" },
      { e: "🌧️", k: "pluie nuage" },
      { e: "❄️", k: "neige froid hiver" },
      { e: "🌹", k: "rose fleur" },
      { e: "🌻", k: "tournesol fleur soleil" },
      { e: "🌿", k: "plante feuille nature zen" },
      { e: "🍀", k: "trefle chance" },
      { e: "🦁", k: "lion force roi" },
      { e: "🐱", k: "chat mignon" },
      { e: "🐶", k: "chien fidele" },
      { e: "🦋", k: "papillon" },
      { e: "🕊️", k: "colombe paix calme" },
      { e: "💻", k: "ordinateur pc travail code" },
      { e: "📱", k: "telephone mobile" },
      { e: "📚", k: "livres lecture etude" },
      { e: "🔒", k: "cadenas securite prive" },
      { e: "🔑", k: "cle acces solution" },
      { e: "⏰", k: "reveil heure temps" },
      { e: "⏳", k: "sablier attente temps" },
      { e: "📌", k: "epingle important note" },
      { e: "💼", k: "travail bureau projet" },
      { e: "🏡", k: "maison foyer homi" },
    ],
  },
];

interface BuiltinStickerSpec {
  id: string;
  topText: string;
  mainText: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  motif: "sun" | "sparkle" | "check" | "comet" | "laugh" | "crown" | "thumb" | "thought" | "coffee" | "lock" | "shield" | "moon";
}

const BUILTIN_STICKER_SPECS: BuiltinStickerSpec[] = [
  { id: "bonjour", topText: "HOMICHAT", mainText: "BONJOUR !", bgStart: "#1B3368", bgEnd: "#0B1633", accent: "#F4C95D", motif: "sun" },
  { id: "merci", topText: "AVEC GRATITUDE", mainText: "MERCI !", bgStart: "#2C225A", bgEnd: "#121330", accent: "#E6C15C", motif: "sparkle" },
  { id: "valide", topText: "100% D'ACCORD", mainText: "VALIDÉ", bgStart: "#0E3B34", bgEnd: "#071E1B", accent: "#34D399", motif: "check" },
  { id: "jarrive", topText: "EN ROUTE", mainText: "J'ARRIVE !", bgStart: "#123C69", bgEnd: "#091B34", accent: "#60A5FA", motif: "comet" },
  { id: "haha", topText: "TROP DRÔLE", mainText: "HAHA !", bgStart: "#4C1D3D", bgEnd: "#1F0D24", accent: "#FB7185", motif: "laugh" },
  { id: "bravo", topText: "FÉLICITATIONS", mainText: "BIEN JOUÉ", bgStart: "#3D2C10", bgEnd: "#1A1408", accent: "#FBBF24", motif: "crown" },
  { id: "daccord", topText: "C'EST NOTÉ", mainText: "D'ACCORD", bgStart: "#16355B", bgEnd: "#0B1A30", accent: "#93C5FD", motif: "thumb" },
  { id: "reflexion", topText: "UN INSTANT", mainText: "JE RÉFLÉCHIS", bgStart: "#2A2456", bgEnd: "#110F29", accent: "#C084FC", motif: "thought" },
  { id: "cafe", topText: "PETITE PAUSE", mainText: "PAUSE CAFÉ", bgStart: "#3E2618", bgEnd: "#1C110A", accent: "#F59E0B", motif: "coffee" },
  { id: "secret", topText: "CONFIDENTIEL", mainText: "TOP SECRET", bgStart: "#1E293B", bgEnd: "#090D16", accent: "#E6C15C", motif: "lock" },
  { id: "force", topText: "COURAGE", mainText: "FORCE À TOI", bgStart: "#3F1D2B", bgEnd: "#180A11", accent: "#F87171", motif: "shield" },
  { id: "bonnenuit", topText: "MODE QUIÉTUDE", mainText: "BONNE NUIT", bgStart: "#101E42", bgEnd: "#060B19", accent: "#FDE68A", motif: "moon" },
];

const STICKER_THEMES = [
  { id: "gold", label: "Or Royal", bgStart: "#1E2F5D", bgEnd: "#0A1128", border: "#E6C15C", text: "#FFF7D6" },
  { id: "emerald", label: "Émeraude", bgStart: "#0F3D36", bgEnd: "#061B18", border: "#34D399", text: "#ECFDF5" },
  { id: "coral", label: "Corail", bgStart: "#4C1D34", bgEnd: "#1D0A15", border: "#FB7185", text: "#FFF1F2" },
  { id: "violet", label: "Cosmique", bgStart: "#2E1F5E", bgEnd: "#110B28", border: "#C084FC", text: "#FAF5FF" },
  { id: "azure", label: "Azur", bgStart: "#123A63", bgEnd: "#07182B", border: "#60A5FA", text: "#EFF6FF" },
];

const builtinCache: Record<string, string> = {};

function drawRoundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawMotif(ctx: CanvasRenderingContext2D, motif: BuiltinStickerSpec["motif"], accent: string) {
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const cx = 144;
  const cy = 110;

  if (motif === "sun") {
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 36, cy + Math.sin(a) * 36);
      ctx.lineTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
      ctx.stroke();
    }
  } else if (motif === "sparkle") {
    const drawStar = (x: number, y: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.quadraticCurveTo(x, y, x, y + r);
      ctx.quadraticCurveTo(x, y, x - r, y);
      ctx.quadraticCurveTo(x, y, x, y - r);
      ctx.closePath();
      ctx.fill();
    };
    drawStar(cx, cy, 36);
    drawStar(cx + 36, cy - 22, 14);
    drawStar(cx - 34, cy + 16, 12);
  } else if (motif === "check") {
    ctx.beginPath();
    ctx.arc(cx, cy, 36, 0, Math.PI * 2);
    ctx.globalAlpha = 0.18;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 17, cy + 1);
    ctx.lineTo(cx - 4, cy + 14);
    ctx.lineTo(cx + 19, cy - 12);
    ctx.stroke();
  } else if (motif === "comet") {
    ctx.beginPath();
    ctx.moveTo(cx - 44, cy + 16);
    ctx.lineTo(cx + 18, cy - 16);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 36, cy + 30);
    ctx.lineTo(cx + 4, cy + 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 26, cy - 20, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (motif === "laugh") {
    ctx.beginPath();
    ctx.arc(cx, cy, 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 8);
    ctx.lineTo(cx - 8, cy - 14);
    ctx.lineTo(cx - 18, cy - 18);
    ctx.moveTo(cx + 18, cy - 8);
    ctx.lineTo(cx + 8, cy - 14);
    ctx.lineTo(cx + 18, cy - 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 18, 0, Math.PI);
    ctx.fill();
  } else if (motif === "crown") {
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy + 20);
    ctx.lineTo(cx - 28, cy - 16);
    ctx.lineTo(cx - 8, cy + 4);
    ctx.lineTo(cx, cy - 24);
    ctx.lineTo(cx + 8, cy + 4);
    ctx.lineTo(cx + 28, cy - 16);
    ctx.lineTo(cx + 34, cy + 20);
    ctx.closePath();
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
  } else if (motif === "thumb") {
    ctx.beginPath();
    ctx.arc(cx, cy, 35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = "800 30px Outfit, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("OK", cx, cy + 2);
  } else if (motif === "thought") {
    ctx.beginPath();
    ctx.arc(cx - 10, cy - 4, 22, 0, Math.PI * 2);
    ctx.arc(cx + 14, cy - 6, 18, 0, Math.PI * 2);
    ctx.arc(cx + 4, cy + 8, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 24, cy + 28, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (motif === "coffee") {
    drawRoundedRectPath(ctx, cx - 26, cy - 8, 46, 36, 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 20, cy + 10, 11, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 18);
    ctx.quadraticCurveTo(cx - 6, cy - 28, cx - 12, cy - 36);
    ctx.moveTo(cx + 4, cy - 18);
    ctx.quadraticCurveTo(cx + 10, cy - 28, cx + 4, cy - 36);
    ctx.stroke();
  } else if (motif === "lock") {
    drawRoundedRectPath(ctx, cx - 24, cy - 2, 48, 36, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - 6, 15, Math.PI, 0);
    ctx.stroke();
  } else if (motif === "shield") {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 34);
    ctx.lineTo(cx + 30, cy - 20);
    ctx.quadraticCurveTo(cx + 28, cy + 16, cx, cy + 32);
    ctx.quadraticCurveTo(cx - 28, cy + 16, cx - 30, cy - 20);
    ctx.closePath();
    ctx.globalAlpha = 0.22;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
  } else if (motif === "moon") {
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0.35 * Math.PI, 1.85 * Math.PI);
    ctx.quadraticCurveTo(cx - 4, cy, cx + 18, cy + 26);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function renderBuiltinStickerPng(spec: BuiltinStickerSpec): string {
  if (builtinCache[spec.id]) return builtinCache[spec.id];
  if (typeof document === "undefined") return "";

  const canvas = document.createElement("canvas");
  canvas.width = 288;
  canvas.height = 288;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.clearRect(0, 0, 288, 288);

  // Outer white/gold die-cut sticker border with drop shadow
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  drawRoundedRectPath(ctx, 18, 18, 252, 252, 54);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();

  // Inner royal gradient card
  drawRoundedRectPath(ctx, 26, 26, 236, 236, 46);
  const grad = ctx.createLinearGradient(26, 26, 262, 262);
  grad.addColorStop(0, spec.bgStart);
  grad.addColorStop(1, spec.bgEnd);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = spec.accent;
  ctx.stroke();

  // Top label
  ctx.fillStyle = spec.accent;
  ctx.font = "700 13px Outfit, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(spec.topText, 144, 54);

  // Center illustration
  drawMotif(ctx, spec.motif, spec.accent);

  // Bottom pill banner
  drawRoundedRectPath(ctx, 38, 178, 212, 58, 22);
  ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = spec.accent;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 24px Outfit, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(spec.mainText, 144, 208, 194);

  const dataUrl = canvas.toDataURL("image/png");
  builtinCache[spec.id] = dataUrl;
  return dataUrl;
}

interface EmojiStickerPickerProps {
  onSelectEmoji: (emoji: string) => void;
  onSendSticker: (imageUrl: string, label: string) => void;
  onClose: () => void;
  refreshKey?: number;
}

export default function EmojiStickerPicker({
  onSelectEmoji,
  onSendSticker,
  onClose,
  refreshKey = 0,
}: EmojiStickerPickerProps) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<"emojis" | "stickers" | "creator">("emojis");
  const [emojiCategory, setEmojiCategory] = useState<string>("faces");
  const [emojiSearch, setEmojiSearch] = useState("");
  const [recentEmojis, setRecentEmojis] = useState<string[]>([]);

  // Custom stickers state
  const [myStickers, setMyStickers] = useState<CustomSticker[]>([]);
  const [loadingStickers, setLoadingStickers] = useState(false);

  // Sticker creator studio state
  const [creatorMode, setCreatorMode] = useState<"photo" | "text">("photo");
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [photoShape, setPhotoShape] = useState<"rounded" | "circle" | "full">("rounded");
  const [borderStyle, setBorderStyle] = useState<"white" | "gold" | "none">("white");
  const [captionText, setCaptionText] = useState("");
  const [expressText, setExpressText] = useState("C'EST VALIDÉ !");
  const [themeId, setThemeId] = useState("gold");
  const [savingSticker, setSavingSticker] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("homichat_recent_emojis") || "[]");
      if (Array.isArray(saved)) setRecentEmojis(saved.slice(0, 16));
    } catch {}
  }, []);

  const loadStickers = async () => {
    setLoadingStickers(true);
    try {
      const list = await getMyStickers();
      setMyStickers(list);
    } catch {}
    setLoadingStickers(false);
  };

  useEffect(() => {
    if (activeTab === "stickers") {
      loadStickers();
    }
  }, [activeTab, refreshKey]);

  const builtinStickers = useMemo(
    () =>
      BUILTIN_STICKER_SPECS.map((spec) => ({
        id: spec.id,
        label: spec.mainText,
        url: renderBuiltinStickerPng(spec),
      })),
    []
  );

  const handleEmojiClick = (emoji: string) => {
    onSelectEmoji(emoji);
    const updated = [emoji, ...recentEmojis.filter((x) => x !== emoji)].slice(0, 16);
    setRecentEmojis(updated);
    try {
      localStorage.setItem("homichat_recent_emojis", JSON.stringify(updated));
    } catch {}
  };

  const filteredEmojis = useMemo(() => {
    const q = emojiSearch.trim().toLowerCase();
    if (!q) {
      const cat = EMOJI_CATEGORIES.find((c) => c.id === emojiCategory) || EMOJI_CATEGORIES[0];
      return cat.items;
    }
    const seen = new Set<string>();
    const matches: EmojiEntry[] = [];
    for (const cat of EMOJI_CATEGORIES) {
      for (const item of cat.items) {
        if (!seen.has(item.e) && (item.k.includes(q) || item.e.includes(q))) {
          seen.add(item.e);
          matches.push(item);
        }
      }
    }
    return matches;
  }, [emojiCategory, emojiSearch]);

  // Live render of the 288x288 custom sticker preview canvas
  useEffect(() => {
    if (activeTab !== "creator") return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 288;
    const H = 288;
    ctx.clearRect(0, 0, W, H);

    const theme = STICKER_THEMES.find((t) => t.id === themeId) || STICKER_THEMES[0];

    if (creatorMode === "photo") {
      if (!sourceImage) {
        // Placeholder guide frame
        drawRoundedRectPath(ctx, 24, 24, 240, 240, 44);
        ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
        ctx.fill();
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(197, 160, 59, 0.45)";
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#8E9CB2";
        ctx.font = "600 15px Outfit, Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Choisissez une image", 144, 138);
        ctx.font = "400 13px Outfit, Segoe UI, sans-serif";
        ctx.fillText("pour créer votre sticker", 144, 162);
        return;
      }

      const pad = borderStyle === "none" ? 10 : 20;
      const innerX = pad;
      const innerY = pad;
      const innerW = W - pad * 2;
      const innerH = H - pad * 2;

      const applyClipPath = (inset = 0) => {
        const x = innerX + inset;
        const y = innerY + inset;
        const w = innerW - inset * 2;
        const h = innerH - inset * 2;
        if (photoShape === "circle") {
          ctx.beginPath();
          ctx.arc(W / 2, H / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
          ctx.closePath();
        } else if (photoShape === "rounded") {
          drawRoundedRectPath(ctx, x, y, w, h, 48);
        } else {
          drawRoundedRectPath(ctx, x, y, w, h, 14);
        }
      };

      if (borderStyle !== "none") {
        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 5;
        applyClipPath(-7);
        ctx.fillStyle = borderStyle === "gold" ? "#E6C15C" : "#FFFFFF";
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      applyClipPath(0);
      ctx.clip();

      // Cover-crop image proportionally
      const scale = Math.max(innerW / sourceImage.width, innerH / sourceImage.height);
      const drawW = sourceImage.width * scale;
      const drawH = sourceImage.height * scale;
      const dx = innerX + (innerW - drawW) / 2;
      const dy = innerY + (innerH - drawH) / 2;
      ctx.drawImage(sourceImage, dx, dy, drawW, drawH);
      ctx.restore();

      const cleanCap = captionText.trim();
      if (cleanCap) {
        ctx.save();
        ctx.font = "800 26px Outfit, Impact, Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.lineWidth = 8;
        ctx.strokeStyle = "#0A1128";
        ctx.strokeText(cleanCap.toUpperCase(), W / 2, H - 38, W - 44);
        ctx.fillStyle = borderStyle === "gold" ? "#FDE68A" : "#FFFFFF";
        ctx.fillText(cleanCap.toUpperCase(), W / 2, H - 38, W - 44);
        ctx.restore();
      }
    } else {
      // Express Text Sticker
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      drawRoundedRectPath(ctx, 18, 18, 252, 252, 56);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.restore();

      drawRoundedRectPath(ctx, 26, 26, 236, 236, 48);
      const grad = ctx.createLinearGradient(26, 26, 262, 262);
      grad.addColorStop(0, theme.bgStart);
      grad.addColorStop(1, theme.bgEnd);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = theme.border;
      ctx.stroke();

      const rawText = (expressText.trim() || "HOMICHAT").toUpperCase();
      const words = rawText.split(/\s+/);
      const lines: string[] = [];
      let current = "";
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (test.length > 11 && current) {
          lines.push(current);
          current = word;
        } else {
          current = test;
        }
      }
      if (current) lines.push(current);
      const finalLines = lines.slice(0, 3);

      const fontSize = finalLines.some((l) => l.length > 10) ? 28 : finalLines.length === 1 ? 36 : 32;
      ctx.font = `800 ${fontSize}px Outfit, Segoe UI, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const lineHeight = fontSize * 1.24;
      const startY = H / 2 - ((finalLines.length - 1) * lineHeight) / 2;

      finalLines.forEach((line, idx) => {
        const y = startY + idx * lineHeight;
        ctx.lineWidth = 6;
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
        ctx.strokeText(line, W / 2, y, 206);
        ctx.fillStyle = theme.text;
        ctx.fillText(line, W / 2, y, 206);
      });
    }
  }, [activeTab, creatorMode, sourceImage, photoShape, borderStyle, captionText, expressText, themeId]);

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        setSourceImage(img);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSaveCreatedSticker = async (sendNow: boolean) => {
    if (creatorMode === "photo" && !sourceImage) {
      showToast("Sélectionnez d'abord une image", "warning");
      return;
    }
    if (creatorMode === "text" && !expressText.trim()) {
      showToast("Saisissez un texte pour votre sticker", "warning");
      return;
    }

    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    setSavingSticker(true);
    try {
      // Export compact WebP (fallback PNG) so stickers stay tiny (~12-30 KB) and cross-platform
      let dataUrl = canvas.toDataURL("image/webp", 0.88);
      if (!dataUrl.startsWith("data:image/webp")) {
        dataUrl = canvas.toDataURL("image/png");
      }
      const label =
        creatorMode === "photo"
          ? captionText.trim() || "Sticker photo"
          : expressText.trim().slice(0, 32);

      const saved = await saveCustomSticker(dataUrl, label);
      setMyStickers((prev) => [saved, ...prev.filter((s) => s.id !== saved.id)]);
      showToast("Sticker créé et ajouté à votre collection", "success");

      if (sendNow) {
        onSendSticker(saved.image_url, saved.label || "Sticker");
        onClose();
      } else {
        setActiveTab("stickers");
      }
    } catch (err: any) {
      showToast(err?.message || "Erreur lors de la création du sticker", "error");
    }
    setSavingSticker(false);
  };

  const handleRemoveSticker = async (e: React.MouseEvent, stickerId: string) => {
    e.stopPropagation();
    try {
      await deleteCustomSticker(stickerId);
      setMyStickers((prev) => prev.filter((s) => s.id !== stickerId));
    } catch {}
  };

  return (
    <div
      className="animate-slide-up"
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        bottom: "54px",
        left: 0,
        width: "352px",
        maxWidth: "calc(100vw - 32px)",
        background: "#0E1834",
        border: "1px solid rgba(197, 160, 59, 0.35)",
        borderRadius: "16px",
        boxShadow: "0 16px 42px rgba(0, 0, 0, 0.65)",
        zIndex: 120,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* Top Switcher Tabs: Emojis | Stickers | Créateur */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "10px 10px 8px",
          borderBottom: "1px solid var(--border-glass)",
          background: "rgba(0, 0, 0, 0.2)",
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab("emojis")}
          className={`btn-alt ${activeTab === "emojis" ? "active" : ""}`}
          style={{ flex: 1, padding: "7px 10px", fontSize: "12.5px", borderRadius: "10px" }}
        >
          <Icon name="smile" size={15} />
          <span>Emojis</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("stickers")}
          className={`btn-alt ${activeTab === "stickers" ? "active" : ""}`}
          style={{ flex: 1, padding: "7px 10px", fontSize: "12.5px", borderRadius: "10px" }}
        >
          <Icon name="sparkles" size={15} />
          <span>Stickers</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("creator")}
          className={`btn-alt ${activeTab === "creator" ? "active" : ""}`}
          style={{ padding: "7px 10px", fontSize: "12.5px", borderRadius: "10px" }}
          title="Créer un sticker personnalisé"
        >
          <Icon name="plus" size={15} />
          <span>Créer</span>
        </button>
      </div>

      {/* TAB 1: EMOJIS */}
      {activeTab === "emojis" && (
        <div style={{ display: "flex", flexDirection: "column", height: "330px" }}>
          <div style={{ padding: "8px 10px 6px" }}>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                className="input-royal"
                placeholder="Rechercher un emoji (ex: rire, coeur, feu...)"
                value={emojiSearch}
                onChange={(e) => setEmojiSearch(e.target.value)}
                style={{ padding: "7px 28px 7px 30px", fontSize: "12.5px", borderRadius: "10px" }}
              />
              <span style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", display: "flex" }}>
                <Icon name="search" size={13} color="var(--text-secondary)" />
              </span>
              {emojiSearch && (
                <button
                  type="button"
                  onClick={() => setEmojiSearch("")}
                  style={{
                    position: "absolute",
                    right: "8px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "transparent",
                    border: "none",
                    color: "var(--text-secondary)",
                    cursor: "pointer",
                    display: "flex",
                  }}
                >
                  <Icon name="x" size={13} />
                </button>
              )}
            </div>
          </div>

          {!emojiSearch && (
            <div
              style={{
                display: "flex",
                gap: "4px",
                padding: "0 10px 6px",
                borderBottom: "1px solid rgba(255,255,255,0.05)",
              }}
            >
              {EMOJI_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setEmojiCategory(cat.id)}
                  className={`icon-btn ${emojiCategory === cat.id ? "active" : ""}`}
                  style={{ flex: 1, height: "30px", borderRadius: "8px", border: "none" }}
                  title={cat.label}
                >
                  <Icon name={cat.icon} size={15} />
                </button>
              ))}
            </div>
          )}

          <div style={{ flex: 1, overflowY: "auto", padding: "8px 10px" }}>
            {!emojiSearch && recentEmojis.length > 0 && (
              <div style={{ marginBottom: "10px" }}>
                <div style={{ fontSize: "10.5px", color: "var(--text-secondary)", marginBottom: "4px", fontWeight: 600, textTransform: "uppercase" }}>
                  Récents
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: "2px" }}>
                  {recentEmojis.map((em) => (
                    <button
                      key={`rec-${em}`}
                      type="button"
                      onClick={() => handleEmojiClick(em)}
                      style={{
                        background: "transparent",
                        border: "none",
                        fontSize: "21px",
                        height: "36px",
                        borderRadius: "8px",
                        cursor: "pointer",
                      }}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ fontSize: "10.5px", color: "var(--text-secondary)", marginBottom: "4px", fontWeight: 600, textTransform: "uppercase" }}>
              {emojiSearch
                ? `Résultats (${filteredEmojis.length})`
                : EMOJI_CATEGORIES.find((c) => c.id === emojiCategory)?.label}
            </div>

            {filteredEmojis.length === 0 ? (
              <div style={{ textAlign: "center", color: "var(--text-secondary)", fontSize: "12.5px", padding: "28px 0" }}>
                Aucun emoji trouvé.
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: "2px" }}>
                {filteredEmojis.map((item, idx) => (
                  <button
                    key={`${item.e}-${idx}`}
                    type="button"
                    onClick={() => handleEmojiClick(item.e)}
                    style={{
                      background: "transparent",
                      border: "none",
                      fontSize: "21px",
                      height: "36px",
                      borderRadius: "8px",
                      cursor: "pointer",
                      transition: "transform 0.12s ease",
                    }}
                  >
                    {item.e}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: STICKERS GALLERY */}
      {activeTab === "stickers" && (
        <div style={{ display: "flex", flexDirection: "column", height: "330px", overflowY: "auto", padding: "10px 12px", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--accent-gold)", textTransform: "uppercase", letterSpacing: "0.6px" }}>
              Mes Stickers ({myStickers.length})
            </span>
            <button
              type="button"
              onClick={() => setActiveTab("creator")}
              className="btn-royal"
              style={{ padding: "5px 10px", fontSize: "11.5px", borderRadius: "8px" }}
            >
              <Icon name="plus" size={13} color="#0A1128" />
              <span>Nouveau sticker</span>
            </button>
          </div>

          {loadingStickers ? (
            <div style={{ fontSize: "12px", color: "var(--text-secondary)", padding: "8px 0" }}>Chargement de vos stickers...</div>
          ) : myStickers.length === 0 ? (
            <div
              onClick={() => setActiveTab("creator")}
              style={{
                padding: "12px",
                borderRadius: "12px",
                border: "1px dashed rgba(197, 160, 59, 0.35)",
                background: "rgba(197, 160, 59, 0.05)",
                textAlign: "center",
                fontSize: "12px",
                color: "var(--text-secondary)",
                cursor: "pointer",
              }}
            >
              Créez votre premier sticker photo ou texte en 1 clic !
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
              {myStickers.map((st) => (
                <div
                  key={st.id}
                  onClick={() => {
                    onSendSticker(st.image_url, st.label || "Sticker");
                    onClose();
                  }}
                  style={{
                    position: "relative",
                    aspectRatio: "1 / 1",
                    borderRadius: "12px",
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid var(--border-glass)",
                    padding: "6px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                  title={st.label || "Envoyer ce sticker"}
                >
                  <img
                    src={getUploadUrl(st.image_url)}
                    alt={st.label || "Sticker"}
                    style={{ width: "100%", height: "100%", objectFit: "contain" }}
                  />
                  <button
                    type="button"
                    onClick={(e) => handleRemoveSticker(e, st.id)}
                    title="Retirer de mes stickers"
                    style={{
                      position: "absolute",
                      top: "4px",
                      right: "4px",
                      width: "20px",
                      height: "20px",
                      borderRadius: "10px",
                      background: "rgba(10, 17, 40, 0.85)",
                      border: "1px solid rgba(248, 113, 113, 0.4)",
                      color: "#f87171",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <Icon name="x" size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.6px", marginTop: "4px" }}>
            Collection HomiChat
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
            {builtinStickers.map((bs) => (
              <button
                key={bs.id}
                type="button"
                onClick={() => {
                  onSendSticker(bs.url, bs.label);
                  onClose();
                }}
                style={{
                  aspectRatio: "1 / 1",
                  borderRadius: "12px",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid var(--border-glass)",
                  padding: "5px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "transform 0.15s ease",
                }}
                title={bs.label}
              >
                {bs.url && <img src={bs.url} alt={bs.label} style={{ width: "100%", height: "100%", objectFit: "contain" }} />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: STICKER CREATOR STUDIO */}
      {activeTab === "creator" && (
        <div style={{ display: "flex", flexDirection: "column", padding: "12px", gap: "10px", maxHeight: "390px", overflowY: "auto" }}>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={handlePhotoFileChange}
          />

          <div style={{ display: "flex", gap: "6px" }}>
            <button
              type="button"
              onClick={() => setCreatorMode("photo")}
              className={`btn-alt ${creatorMode === "photo" ? "active" : ""}`}
              style={{ flex: 1, padding: "6px 10px", fontSize: "12px", borderRadius: "9px" }}
            >
              <Icon name="image" size={14} />
              <span>Depuis une image</span>
            </button>
            <button
              type="button"
              onClick={() => setCreatorMode("text")}
              className={`btn-alt ${creatorMode === "text" ? "active" : ""}`}
              style={{ flex: 1, padding: "6px 10px", fontSize: "12px", borderRadius: "9px" }}
            >
              <Icon name="edit" size={14} />
              <span>Sticker Texte</span>
            </button>
          </div>

          {/* Live Sticker Preview */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px" }}>
            <canvas
              ref={previewCanvasRef}
              width={288}
              height={288}
              onClick={() => {
                if (creatorMode === "photo") photoInputRef.current?.click();
              }}
              style={{
                width: "136px",
                height: "136px",
                borderRadius: "14px",
                background: "repeating-conic-gradient(rgba(255,255,255,0.04) 0% 25%, transparent 0% 50%) 50% / 16px 16px",
                border: "1px solid var(--border-glass)",
                cursor: creatorMode === "photo" ? "pointer" : "default",
                flexShrink: 0,
              }}
            />

            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "7px" }}>
              {creatorMode === "photo" ? (
                <>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="btn-alt"
                    style={{ padding: "7px 10px", fontSize: "12px", borderColor: "var(--accent-gold)", color: "var(--accent-gold)" }}
                  >
                    <Icon name="image" size={14} />
                    <span>{sourceImage ? "Changer d'image" : "Choisir une photo"}</span>
                  </button>

                  <div style={{ display: "flex", gap: "4px" }}>
                    {[
                      { id: "rounded", l: "Arrondi" },
                      { id: "circle", l: "Rond" },
                      { id: "full", l: "Plein" },
                    ].map((sh) => (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => setPhotoShape(sh.id as any)}
                        className={`btn-alt ${photoShape === sh.id ? "active" : ""}`}
                        style={{ flex: 1, padding: "4px", fontSize: "11px", borderRadius: "7px" }}
                      >
                        {sh.l}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: "flex", gap: "4px" }}>
                    {[
                      { id: "white", l: "Bord blanc" },
                      { id: "gold", l: "Bord or" },
                      { id: "none", l: "Sans" },
                    ].map((bd) => (
                      <button
                        key={bd.id}
                        type="button"
                        onClick={() => setBorderStyle(bd.id as any)}
                        className={`btn-alt ${borderStyle === bd.id ? "active" : ""}`}
                        style={{ flex: 1, padding: "4px", fontSize: "10.5px", borderRadius: "7px" }}
                      >
                        {bd.l}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                  {STICKER_THEMES.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setThemeId(th.id)}
                      className={`btn-alt ${themeId === th.id ? "active" : ""}`}
                      style={{ padding: "5px 8px", fontSize: "11px", borderRadius: "8px", flex: "1 1 45%" }}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {creatorMode === "photo" ? (
            <input
              type="text"
              className="input-royal"
              placeholder="Texte sur le sticker (optionnel, ex: VALIDÉ !)"
              maxLength={22}
              value={captionText}
              onChange={(e) => setCaptionText(e.target.value)}
              style={{ padding: "8px 11px", fontSize: "12.5px" }}
            />
          ) : (
            <input
              type="text"
              className="input-royal"
              placeholder="Texte de votre sticker (ex: J'ARRIVE !)"
              maxLength={28}
              value={expressText}
              onChange={(e) => setExpressText(e.target.value)}
              style={{ padding: "8px 11px", fontSize: "12.5px" }}
            />
          )}

          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="button"
              disabled={savingSticker}
              onClick={() => handleSaveCreatedSticker(false)}
              className="btn-alt"
              style={{ flex: 1, padding: "9px", fontSize: "12px" }}
            >
              <span>Enregistrer</span>
            </button>
            <button
              type="button"
              disabled={savingSticker}
              onClick={() => handleSaveCreatedSticker(true)}
              className="btn-royal"
              style={{ flex: 1.3, padding: "9px", fontSize: "12px" }}
            >
              <Icon name="send" size={14} color="#0A1128" />
              <span>{savingSticker ? "Création..." : "Créer & Envoyer"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
