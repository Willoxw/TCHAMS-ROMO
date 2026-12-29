import { useState } from "react";

import { PhotoInput } from "@/components/PhotoInput";
import { Card, Divider, IconCheck, IconLock, InitialBadge, Ornament } from "@/components/Theme";
import { useAudio } from "@/lib/audio";
import { friendlyError, other, ROLE_LABEL } from "@/lib/engine";
import { PhotoError, preparePhoto } from "@/lib/photo";
import { usePhotoUrl } from "@/lib/usePhoto";
import type { Role } from "@/lib/types";
import { cn } from "@/utils/cn";
import { Notice, type PageProps } from "./common";

/** Envoi des photos : cachées en Challenge, montrées puis choisies en Puzzle ensemble. */
export function UploadPage({ state, session, act, backend, snap }: PageProps) {
  const me = session.role;
  const otherRole = other(me);
  const chime = useAudio().chime;

  const mine = state.photos[me];
  const theirs = state.photos[otherRole];
  const mineReady = Boolean(mine && state.players[me].photoRev === mine.rev);
  const theirsReady = Boolean(theirs && state.players[otherRole].photoRev === theirs.rev);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const myUrl = usePhotoUrl(backend, session, me, me, mine?.rev, state.phase, state.mode);
  const theirUrl = usePhotoUrl(backend, session, me, otherRole, theirs?.rev, state.phase, state.mode);

  const pick = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const prepared = await preparePhoto(file);
      const rev = Date.now();
      await backend.uploadPhoto(session, rev, prepared.blob);
      act({ type: "photo", rev });
      chime("shared");
    } catch (err) {
      setError(err instanceof PhotoError ? err.message : friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const keepMine = () => {
    if (!mine) return;
    chime("select");
    act({ type: "photo", rev: mine.rev });
  };

  const vote = (owner: Role) => {
    chime("select");
    act({ type: "votePhoto", owner });
  };

  const isEnsemble = state.mode === "ensemble";
  const myVote = state.sharedOwnerVote[me];
  const theirVote = state.sharedOwnerVote[otherRole];
  const picksDiffer = Boolean(myVote && theirVote && myVote !== theirVote);

  return (
    <div className="flex flex-1 flex-col gap-4 pb-6">
      <Card className="animate-fade-up p-5 sm:p-6">
        <Ornament label="Les photos" />
        <h1 className="mt-3 text-center text-4xl sm:text-[2.6rem]">
          {isEnsemble ? "Les deux photos" : "Vos photos secrètes"}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-center text-sm leading-relaxed text-cream/65">
          {isEnsemble
            ? "Envoyez chacun une photo. Vous choisirez ensuite celle qui deviendra votre puzzle commun."
            : `Envoyez une photo : elle restera cachée à ${ROLE_LABEL[otherRole]} jusqu'au départ. Vous, vous reconstituerez la sienne.`}
        </p>
      </Card>

      {/* Ma photo */}
      <Card className="animate-fade-up p-4 sm:p-5">
        <header className="flex items-center gap-3">
          <InitialBadge role={me} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl leading-none text-cream">Vous</p>
            <p className="mt-1 text-[0.6rem] font-medium uppercase tracking-[0.2em] text-cream/45">Votre photo</p>
          </div>
          {mineReady ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-fir/40 bg-fir/10 px-2.5 py-1 text-[0.58rem] font-medium uppercase tracking-[0.16em] text-fir">
              <IconCheck className="h-3 w-3" />
              Prête
            </span>
          ) : null}
        </header>

        <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:items-start">
          <div className="mx-auto w-full max-w-[12.5rem] sm:max-w-none">
            {myUrl ? (
              <img
                src={myUrl}
                alt="Votre photo, recadrée au carré"
                className="aspect-square w-full rounded-2xl border border-gold/25 object-cover shadow-[0_20px_46px_-26px_rgba(0,0,0,0.95)]"
                draggable={false}
              />
            ) : (
              <div className="grid aspect-square w-full place-items-center rounded-2xl border border-dashed border-gold/20 bg-night-800/40 px-3 text-center text-[0.62rem] uppercase tracking-[0.22em] text-cream/35">
                {busy ? "Envoi en cours…" : "Aucune photo"}
              </div>
            )}
          </div>
          <div className="min-w-0 space-y-2.5">
            {mine && !mineReady ? (
              <button type="button" className="btn btn-gold w-full" onClick={keepMine}>
                Garder cette photo
              </button>
            ) : null}
            <PhotoInput
              onPick={(file) => void pick(file)}
              busy={busy}
              compact
              label={mineReady ? "Changer de photo" : mine ? "Choisir une nouvelle photo" : "Choisir ma photo"}
            />
            <p className="text-center text-[0.64rem] leading-relaxed text-cream/40">
              Recadrée au carré, compressée et remise à l'endroit avant l'envoi.
            </p>
          </div>
        </div>

        {error ? (
          <Notice tone="error" className="mt-4">
            {error}
          </Notice>
        ) : null}
      </Card>

      {/* La photo de l'autre / le choix commun */}
      <Card className="animate-fade-up p-4 sm:p-5">
        <header className="flex items-center gap-3">
          <InitialBadge role={otherRole} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl leading-none text-cream">{ROLE_LABEL[otherRole]}</p>
            <p className="mt-1 text-[0.6rem] font-medium uppercase tracking-[0.2em] text-cream/45">
              {isEnsemble ? "Sa photo" : "Sa photo, encore secrète"}
            </p>
          </div>
          <span
            className={cn(
              "inline-block h-1.5 w-1.5 shrink-0 rounded-full",
              snap.online[otherRole] ? "animate-pulse bg-fir" : "bg-rose/70",
            )}
          />
        </header>

        {isEnsemble && mineReady && theirsReady ? (
          <div className="mt-4">
            <Divider className="mb-4" />
            <p className="eyebrow text-center">Quelle photo devient notre puzzle ?</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {([me, otherRole] as Role[]).map((owner) => {
                const url = owner === me ? myUrl : theirUrl;
                const chosenByMe = myVote === owner;
                const chosenByThem = theirVote === owner;
                return (
                  <button
                    key={owner}
                    type="button"
                    onClick={() => vote(owner)}
                    aria-pressed={chosenByMe}
                    className={cn(
                      "group relative overflow-hidden rounded-2xl border text-left transition duration-200 active:scale-[0.985]",
                      chosenByMe
                        ? "border-gold shadow-[0_0_0_2px_rgba(232,207,154,0.55),0_20px_44px_-26px_rgba(232,207,154,0.7)]"
                        : "border-gold/20 hover:border-gold/55",
                    )}
                  >
                    {url ? (
                      <img
                        src={url}
                        alt={`Photo de ${ROLE_LABEL[owner]}`}
                        className="aspect-square w-full object-cover"
                        draggable={false}
                      />
                    ) : (
                      <span className="block aspect-square w-full animate-pulse bg-night-800" />
                    )}
                    <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-1.5 bg-gradient-to-t from-night-900/95 via-night-900/50 to-transparent px-2.5 pb-2 pt-7">
                      <span className="font-display text-lg leading-none text-cream">
                        {owner === me ? "La vôtre" : ROLE_LABEL[owner]}
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        {chosenByMe ? (
                          <span className="rounded-full bg-gold px-2 py-0.5 text-[0.5rem] font-semibold uppercase tracking-[0.14em] text-night-900">
                            Vous
                          </span>
                        ) : null}
                        {chosenByThem ? (
                          <span className="rounded-full bg-rose/90 px-2 py-0.5 text-[0.5rem] font-semibold uppercase tracking-[0.14em] text-night-900">
                            {ROLE_LABEL[otherRole]}
                          </span>
                        ) : null}
                      </span>
                    </span>
                    {chosenByMe ? (
                      <span className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-gold text-night-900 shadow-[0_6px_18px_rgba(0,0,0,0.55)]">
                        <IconCheck className="h-4 w-4" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            {picksDiffer ? (
              <Notice tone="info" className="mt-3 text-center text-[0.78rem]">
                Vos choix ne se rejoignent pas encore. Touchez la photo choisie par {ROLE_LABEL[otherRole]} — ou attendez
                qu'un même élan vous rassemble.
              </Notice>
            ) : (
              <p className="mt-3 text-center text-[0.68rem] leading-relaxed text-cream/45">
                Touchez la même photo tous les deux : le puzzle se mettra en place au top départ.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-4">
            {isEnsemble && theirUrl ? (
              <div className="mx-auto w-full max-w-[12.5rem]">
                <img
                  src={theirUrl}
                  alt={`Photo de ${ROLE_LABEL[otherRole]}`}
                  className="aspect-square w-full rounded-2xl border border-gold/25 object-cover shadow-[0_20px_46px_-26px_rgba(0,0,0,0.95)]"
                  draggable={false}
                />
              </div>
            ) : null}
            <div
              className={cn(
                "flex items-center gap-3 rounded-2xl border border-gold/12 bg-night-800/35 px-3 py-3",
                isEnsemble && theirUrl ? "mt-3" : "",
              )}
            >
              {theirsReady ? (
                <IconLock className="h-4 w-4 shrink-0 text-gold/70" />
              ) : (
                <span className="h-4 w-4 shrink-0 animate-spin rounded-full border border-gold/25 border-t-gold/80" />
              )}
              <p className="text-[0.8rem] leading-relaxed text-cream/65">
                {isEnsemble
                  ? theirsReady
                    ? `La photo de ${ROLE_LABEL[otherRole]} est prête. Il ne manque plus que la vôtre pour choisir le puzzle.`
                    : `${ROLE_LABEL[otherRole]} n'a pas encore envoyé sa photo.`
                  : theirsReady
                    ? `La photo de ${ROLE_LABEL[otherRole]} est prête. Elle reste cachée jusqu'au départ.`
                    : `${ROLE_LABEL[otherRole]} n'a pas encore envoyé sa photo.`}
              </p>
            </div>
            {!mineReady ? (
              <p className="mt-3 text-center text-[0.68rem] text-cream/40">Envoyez votre photo pour continuer.</p>
            ) : null}
          </div>
        )}
      </Card>
    </div>
  );
}
