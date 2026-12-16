import Image from "next/image";
import { CopyButton } from "@/components/CopyButton";
import { formatEventDate, formatEventTime, zonedTimeToUtc } from "@/lib/time";
import type { TemplateProps } from "../types";
import { themeStyle } from "../themes";
import { Countdown } from "./Countdown";
import { CoverGate } from "./CoverGate";
import { Gallery } from "./Gallery";
import { RsvpSection } from "./RsvpSection";
import styles from "./classic.module.css";
import pattern from "./assets/minang-pattern.png";
import house from "./assets/rumah-gadang.png";
import leaves from "./assets/gold-leaves.png";
import flowers from "./assets/flowers.png";
import arch from "./assets/arch-frame.svg";

type Content = TemplateProps["content"];

function Person({ person, role }: { person: Content["bride"]; role: string }) {
  return (
    <div className={styles.person}>
      {person.photoUrl && (
        <div className={styles.portrait}>
          <img className={styles.archFrame} src={arch.src} alt="" />
          <div className={styles.archPhoto}>
            <Image src={person.photoUrl} alt={person.fullName} fill sizes="303px" className={styles.photo} />
          </div>
          <img className={styles.portraitLeaves} src={leaves.src} alt="" />
        </div>
      )}
      <h3>{person.fullName}</h3>
      <p>{role}{person.birthOrder && ` ${person.birthOrder}`} dari {person.parents}</p>
      {person.instagram && <a href={`https://instagram.com/${encodeURIComponent(person.instagram)}`} target="_blank" rel="noreferrer">@{person.instagram}</a>}
    </div>
  );
}

function EventCard({ title, event, timezone }: { title: string; event: Content["akad"]; timezone: string }) {
  return (
    <article className={styles.eventCard}>
      <img className={styles.eventFlowers} src={flowers.src} alt="" />
      <h3>{title}</h3>
      <p className={styles.eventDate}>{formatEventDate(event.startsAt, timezone)}</p>
      <p className={styles.eventVenue}>{event.venue}</p>
      <p className={styles.eventAddress}>{event.address}</p>
      <p className={styles.eventTime}>
        {formatEventTime(event.startsAt, timezone)}
        {event.endsAt && ` – ${formatEventTime(event.endsAt, timezone)}`}
      </p>
      {event.mapsUrl && <a className={styles.button} href={event.mapsUrl} target="_blank" rel="noreferrer">Maps</a>}
    </article>
  );
}

function Location({ event }: { event: Content["akad"] }) {
  // Maps belong to the event content, never to a static screenshot from another invitation.
  const map = `https://maps.google.com/maps?q=${encodeURIComponent(`${event.venue}, ${event.address}`)}&output=embed`;
  return (
    <figure className={styles.location}>
      {event.mapImageUrl ? (
        <a href={event.mapsUrl || map} target="_blank" rel="noreferrer">
          <Image src={event.mapImageUrl} alt={`Peta lokasi ${event.venue}`} width={304} height={247} sizes="304px" className={styles.mapImage} />
        </a>
      ) : <iframe src={map} title={`Peta lokasi ${event.venue}`} loading="lazy" referrerPolicy="no-referrer" />}
      <figcaption><strong>{event.venue}</strong><p>{event.address}</p></figcaption>
    </figure>
  );
}

export function ClassicTemplate({ slug, content, guest, token, preview, theme, startOpen }: TemplateProps) {
  const coupleName = `${content.bride.nickname} & ${content.groom.nickname}`;
  const guestName = guest ? [guest.name, guest.partnerName].filter(Boolean).join(" & ") : (content.recipientName || null);
  return (
    <CoverGate
      coupleName={coupleName}
      title={content.coverTitle || theme.coverTitle}
      themeId={theme.id}
      startOpen={startOpen}
      ornament={theme.ornament}
      style={themeStyle(theme) as React.CSSProperties}
      guestName={guestName}
      musicUrl={content.musicUrl}
      coverImage={<Image src={content.coverImageUrl} alt="" fill priority sizes="(max-width: 390px) 100vw, 390px" className={styles.photo} />}
      portraitImage={<Image src={content.coverPortraitUrl || content.coverImageUrl} alt={coupleName} fill priority sizes="256px" className={styles.photo} />}
    >
      <div className={styles.details}>
        <section className={styles.hero} data-section="hero">
          <div className={styles.heroPattern}><img src={pattern.src} alt="" /></div>
          <img className={styles.heroHouse} src={house.src} alt="" />
          <p className={styles.heroKicker}>PERNIKAHAN</p>
          <h2 className={styles.heroNames}>{content.bride.nickname}<br />&amp;<br />{content.groom.nickname}</h2>
          <p className={styles.heroDate}>{formatEventDate(content.resepsi.startsAt, content.timezone)}</p>
          <Countdown target={zonedTimeToUtc(content.resepsi.startsAt, content.timezone).getTime()} />
        </section>

        {content.quote.text && (
          <section className={styles.quote} data-section="quote">
            <Image src={content.quote.imageUrl || content.coverImageUrl} alt="" fill sizes="390px" className={styles.photo} />
            <span className={styles.quoteTopCurve} aria-hidden />
            <img className={styles.quoteHouse} src={house.src} alt="" />
            <blockquote className={styles.quoteCard}>
              <p>“{content.quote.text}”</p>
              {content.quote.source && <cite>{content.quote.source}</cite>}
            </blockquote>
            <img className={styles.quoteLeavesTop} src={leaves.src} alt="" />
            <img className={styles.quoteLeavesBottom} src={leaves.src} alt="" />
            <span className={styles.quoteBottomCurve} aria-hidden />
          </section>
        )}

        <section className={styles.couple} data-section="couple">
          <h2>{theme.greeting}</h2>
          <p className={styles.coupleIntro}>{theme.intro}</p>
          <Person person={content.bride} role="Putri" />
          <p className={styles.ampersand}>&amp;</p>
          <Person person={content.groom} role="Putra" />
        </section>

        <section className={styles.events} data-section="event">
          <div className={styles.eventPattern}><img src={pattern.src} alt="" /></div>
          <h2>Acara Pernikahan</h2>
          <p className={styles.eventIntro}>Tanpa mengurangi rasa hormat, kami mengundang Bapak/Ibu untuk dapat hadir pada acara pernikahan kami yang insyaAllah akan dilaksanakan pada:</p>
          <EventCard title="Akad" event={content.akad} timezone={content.timezone} />
          <EventCard title="Resepsi" event={content.resepsi} timezone={content.timezone} />
        </section>

        <section className={styles.locations} data-section="location" aria-label="Lokasi acara">
          <Location event={content.akad} />
          <Location event={content.resepsi} />
        </section>

        {content.galleryUrls.length > 0 && (
          <section className={styles.gallerySection} data-section="gallery">
            <h2>Momen Kami</h2>
            <Gallery urls={content.galleryUrls} coupleName={coupleName} />
          </section>
        )}

        {content.momenUrl && (
          <section className={styles.momen} data-section="momen">
            <h2>Share the Moment</h2>
            <p>Abadikan momen di acara kami dengan bingkai khusus. Fotomu langsung masuk ke galeri bersama.</p>
            <div className={styles.momenActions}>
              <a className={styles.button} href={content.momenUrl} target="_blank" rel="noreferrer">Buka Kamera</a>
              <a className={styles.button} href={`${content.momenUrl}#galeri`} target="_blank" rel="noreferrer">Lihat Galeri</a>
            </div>
          </section>
        )}

        <section className={styles.rsvpSection} data-section="rsvp">
          <p className={styles.rsvpIntro}>Kami mohon kesediaan Bapak/Ibu/Saudara/i untuk mengisi konfirmasi kehadiran di bawah ini.</p>
          <RsvpSection slug={slug} token={token} guest={guest} preview={preview} />
        </section>

        {content.gifts.length > 0 && (
          <section className={styles.gifts} data-section="gift">
            <div className={styles.giftCard}>
              <h2>Tanda Kasih</h2>
              <p>Doa dan kehadiran Anda merupakan hadiah terindah bagi kami. Bagi yang ingin berbagi tanda kasih, kami menyediakan informasi rekening di bawah ini.</p>
              <div className={styles.giftAccounts}>
                {content.gifts.map((gift, index) => (
                  <div className={styles.giftAccount} key={`${gift.bank}-${gift.accountNumber}-${index}`} role="group" aria-label={`Rekening ${gift.bank} atas nama ${gift.accountName}`}>
                    <p className={styles.bankName}>{gift.bank}</p>
                    <strong className={styles.accountNumber}>{gift.accountNumber}</strong>
                    <p className={styles.accountName}>{gift.accountName}</p>
                    <CopyButton value={gift.accountNumber} label="Salin Nomor Rekening" className={styles.button} />
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </CoverGate>
  );
}
