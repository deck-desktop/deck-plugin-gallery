// The Gallery on Deck's phone app (the `Mobile` export), drawn with Deck's phone kit: the PC's photos and videos,
// newest first and grouped by date, filtered to photos, videos or favourites, as a grid of the system's thumbnails;
// and a picture's screen, large, with its date, size and folder, a star, Delete (to the Recycle Bin, behind a confirm),
// the ones either side, and for a video, Play on the PC. The index and favourites are the PC's (store.ts).
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Image as ImageIcon, Loader2, Play, Star, Trash2 } from "lucide-react";
import { fsOpen, fsThumbnail } from "../../shim/bridge.js";
import { Button, Group, Row, Sheet, Stack, toast, useNav } from "../../shim/mobile.js";
import { favKey, fmtSize, folderOf, groupByDate, kindOf, nameOf, visible, when, type Filter, type Item } from "../logic";
import { favourites, getItems, getSettings, getVersion, isLoaded, load, scanState, subscribe, toggleFavourite, trash } from "../store";
import { useThumb } from "../thumbs";

const STAR = "rgb(var(--tone-amber-300))";
const PAGE = 240;
const FILTERS: [Filter, string][] = [["all", "All"], ["photos", "Photos"], ["videos", "Videos"], ["favourites", "Favourites"]];
const useGallery = () => useSyncExternalStore(subscribe, getVersion);

function Tile({ it, onOpen }: { it: Item; onOpen: () => void }) {
  const url = useThumb(it.path);
  const fav = favourites().has(favKey(it.path));
  return (
    <button onClick={onOpen} className="relative block aspect-square w-full overflow-hidden bg-panel" style={{ borderRadius: 6 }}>
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : url === "" ? <ImageIcon size={20} className="m-auto text-text-muted" /> : null}
      {kindOf(it.path) === "video" && <span className="absolute bottom-1 left-1 grid place-items-center rounded-full bg-black/60 text-white" style={{ width: 22, height: 22 }}><Play size={12} fill="currentColor" /></span>}
      {fav && <Star size={14} className="absolute right-1 top-1" style={{ color: STAR }} fill="currentColor" />}
    </button>
  );
}

/** One picture, large: the system's thumbnail at the phone's width, which is what a phone can show anyway. */
function Viewer({ list, first }: { list: Item[]; first: number }) {
  const nav = useNav();
  useGallery();
  const [i, setI] = useState(first);
  const [url, setUrl] = useState("");
  const [ask, setAsk] = useState(false);
  const it = list[i];
  useEffect(() => {
    if (!it) return;
    let u = "";
    setUrl("");
    fsThumbnail(it.path, 1440).then((b) => { u = URL.createObjectURL(new Blob([b as BlobPart], { type: "image/png" })); setUrl(u); }, (e) => console.warn("[gallery] picture failed", e));
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [it?.path]);
  if (!it) return <p className="mx-5 mt-6 text-[14px] text-text-muted">Nothing here any more.</p>;
  const fav = favourites().has(favKey(it.path));
  const video = kindOf(it.path) === "video";
  const nav2 = "grid shrink-0 place-items-center rounded-full bg-panel text-text-secondary active:bg-white/10 disabled:opacity-30";
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-8">
      <div className="relative mx-4 mt-3 grid place-items-center overflow-hidden bg-black" style={{ borderRadius: 14, minHeight: 240 }}>
        {url ? <img src={url} alt={nameOf(it.path)} className="block max-h-[60vh] w-full object-contain" /> : <Loader2 size={22} className="my-24 animate-spin text-text-muted" />}
        {video && url && <span className="absolute grid place-items-center rounded-full bg-black/60 text-white" style={{ width: 56, height: 56 }}><Play size={26} fill="currentColor" /></span>}
      </div>
      <div className="mx-4 mt-3 flex items-center gap-2">
        <button aria-label="Newer" disabled={i === 0} onClick={() => setI(i - 1)} className={nav2} style={{ width: 44, height: 44 }}><ChevronLeft size={22} /></button>
        <span className="min-w-0 flex-1 truncate text-center text-[14px] text-text-muted">{i + 1} of {list.length}</span>
        <button aria-label="Older" disabled={i >= list.length - 1} onClick={() => setI(i + 1)} className={nav2} style={{ width: 44, height: 44 }}><ChevronRight size={22} /></button>
      </div>
      <Group>
        <Row label={<span className="block truncate">{nameOf(it.path)}</span>} note={new Date(when(it)).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} value={fmtSize(it.size)} />
        <Row label="Folder" note={<span className="block break-all">{folderOf(it.path)}</span>} />
      </Group>
      <div className="mx-4 mt-4 flex flex-col gap-2">
        {video && <Button kind="primary" icon={<Play size={17} />} onClick={() => void fsOpen(it.path).then(() => toast("Playing on the PC"), (e) => toast(String(e), "error"))} className="w-full">Play on the PC</Button>}
        <Button icon={<Star size={17} fill={fav ? "currentColor" : "none"} style={fav ? { color: STAR } : undefined} />} onClick={() => toggleFavourite(it.path)} className="w-full">{fav ? "Favourite" : "Add to favourites"}</Button>
        <Button kind="danger" icon={<Trash2 size={17} />} onClick={() => setAsk(true)} className="w-full">Delete</Button>
      </div>
      <AnimatePresence>
        {ask && (
          <Sheet title={`Delete ${nameOf(it.path)}?`} onClose={() => setAsk(false)}>
            <p className="px-4 pb-3 text-[14px] leading-[1.5] text-text-secondary">It goes to the PC's Recycle Bin, where it can be restored.</p>
            <div className="flex flex-col gap-2 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
              <Button kind="danger" onClick={() => void trash(it.path).then(() => { setAsk(false); toast("Deleted"); if (list.length <= 1) nav.back(); else { list.splice(i, 1); setI(Math.min(i, list.length - 1)); } }, (e) => toast(String(e), "error"))} className="w-full">Delete</Button>
              <Button onClick={() => setAsk(false)} className="w-full">Cancel</Button>
            </div>
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  );
}

function Home() {
  const nav = useNav();
  useGallery();
  const [filter, setFilter] = useState<Filter>("all");
  const [shown, setShown] = useState(PAGE);
  useEffect(() => { void load(); }, []);
  const s = getSettings(), scan = scanState();
  const list = useMemo(() => visible(getItems(), { filter, query: "", hidden: s.hidden, favourites: favourites() }), [getVersion(), filter]); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useMemo(() => groupByDate(list.slice(0, shown), Date.now()), [list, shown]);
  let at = 0;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-8">
      <div className="mx-4 mt-3 flex gap-1 rounded-full bg-panel p-1">
        {FILTERS.map(([v, l]) => <button key={v} onClick={() => { setFilter(v); setShown(PAGE); }} className={"h-9 flex-1 rounded-full text-[13.5px] " + (filter === v ? "bg-card text-text-primary" : "text-text-muted")}>{l}</button>)}
      </div>
      {!isLoaded() ? <p className="mx-5 mt-6 flex items-center gap-2 text-[14px] text-text-muted"><Loader2 size={16} className="animate-spin" />Reading the gallery…</p>
        : !list.length ? <p className="mx-5 mt-6 text-[14px] text-text-muted">{scan.scanning ? "Looking for photos on the PC…" : "Nothing here."}</p>
        : groups.map((g) => {
          const start = at; at += g.items.length;
          return (
            <div key={g.label} className="mt-4">
              <div className="mx-5 mb-2 text-[14px] text-text-muted">{g.label}</div>
              <div className="mx-3 grid grid-cols-3 gap-1">
                {g.items.map((it, j) => <Tile key={it.path} it={it} onOpen={() => nav.push(<Viewer list={list.slice()} first={start + j} />, nameOf(it.path))} />)}
              </div>
            </div>
          );
        })}
      {list.length > shown && <div className="mx-4 mt-4"><Button onClick={() => setShown((n) => n + PAGE)} className="w-full">Show more ({list.length - shown} left)</Button></div>}
    </div>
  );
}

export function Mobile() {
  return <div className="flex h-full min-h-0 flex-col bg-app text-text-primary"><Stack root={<Home />} /></div>;
}
