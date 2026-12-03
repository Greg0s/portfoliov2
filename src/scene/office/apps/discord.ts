/**
 * Discord (office spec §6, « Les logiciels », Grégoire's ask of 2 December 2026): its small loading window first, then the app, on the
 * servers MMI and IMAC, open on IMAC's #pet-pics. A click on a server opens it, on a channel its messages, the latest at the
 * bottom. The messages are made up; the pets' photos are the ones Grégoire chose.
 */
import './discord.css';
import { escape, frame } from './frame';
import type { MountApp } from './types';

const TEXT = {
  fr: {
    updates: 'Vérification des mises à jour…',
    starting: 'Démarrage…',
    online: 'En ligne',
    write: (channel: string) => `Envoyer un message dans #${channel}`,
    today: 'Aujourd’hui à',
    welcome: (server: string) => `Bienvenue sur ${server}`,
  },
  en: {
    updates: 'Checking for updates…',
    starting: 'Starting…',
    online: 'Online',
    write: (channel: string) => `Message #${channel}`,
    today: 'Today at',
    welcome: (server: string) => `Welcome to ${server}`,
  },
};

interface Message {
  author: string;
  color: string;
  time: string;
  lines: string[];
  /** The author's picture (`public/images/screen/<avatar>.webp`), otherwise their initial on their colour. */
  avatar?: string;
  /** A photo posted: its path, width and height. */
  image?: [string, number, number];
}

/** #pet-pics, open first (Grégoire's ask of 3 December 2026): pets' photos he chose, some as the authors' pictures. */
const PETS: Message[] = [
  {
    author: 'pixel_pingouin',
    color: '#f0b232',
    avatar: 'discord/avatar-tabby',
    time: '08:41',
    lines: ['il a trouvé son verre préféré 🍷'],
    image: ['cat-glass', 400, 232],
  },
  {
    author: 'shader_enjoyer',
    color: '#23a55a',
    avatar: 'discord/avatar-peeking-cat',
    time: '08:57',
    lines: ['le mien fait pareil mais à l’envers'],
    image: ['bird-glass', 300, 300],
  },
  {
    author: 'kiwi',
    color: '#eb459e',
    avatar: 'discord/avatar-frog-dog',
    time: '09:20',
    lines: ['l’un des deux a abandonné la balade'],
    image: ['bulldogs', 320, 320],
  },
  {
    author: 'tom_motion',
    color: '#f47b67',
    avatar: 'discord/avatar-orange-cat',
    time: '09:34',
    lines: ['il a neigé cette nuit 🦔'],
    image: ['hedgedog', 300, 383],
  },
  {
    author: 'margaux.ui',
    color: '#00a8fc',
    avatar: 'discord/avatar-kitten',
    time: '10:02',
    lines: ['trouvé en sortant du métro 🥹'],
    image: ['cat-hole', 300, 292],
  },
  {
    author: 'greg',
    color: '#5865f2',
    avatar: 'avatar',
    time: '10:15',
    lines: ['moi quand le rendu Blender finit enfin'],
    image: ['cat-surprised', 280, 350],
  },
];

interface Server {
  name: string;
  short: string;
  color: string;
  icon?: string;
  channels: string[];
  voice: string[];
  messages: Record<string, Message[]>;
}

/** French schools' servers: their channels stay in French in both languages. */
const SERVERS: Server[] = [
  {
    name: 'IMAC',
    short: 'IMAC',
    color: '#e8590c',
    icon: 'images/screen/discord-imac.webp',
    channels: ['annonces', 'général', 'projets', 'entraide-code', 'memes', 'pet-pics'],
    voice: ['Général', 'Projet tutoré'],
    messages: {
      'pet-pics': PETS,
      général: [
        {
          author: 'pixel_pingouin',
          color: '#f0b232',
          time: '09:12',
          lines: ['quelqu’un a réussi à faire marcher les ombres en WebGL ?'],
        },
        {
          author: 'shader_enjoyer',
          color: '#23a55a',
          time: '09:15',
          lines: ['oui, regarde la shadow map, et baisse le bias', 'sinon tout est rayé'],
        },
        {
          author: 'greg',
          color: '#5865f2',
          avatar: 'avatar',
          time: '09:16',
          lines: ['je confirme, j’ai passé 2 h dessus hier 😅'],
        },
        {
          author: 'kiwi',
          color: '#eb459e',
          time: '10:03',
          lines: ['rendu du projet tutoré vendredi 18 h, n’oubliez pas'],
        },
      ],
      annonces: [
        {
          author: 'IMAC Bot',
          color: '#5865f2',
          time: '08:00',
          lines: ['📢 Le planning des soutenances est en ligne.'],
        },
      ],
      projets: [
        {
          author: 'greg',
          color: '#5865f2',
          time: '14:22',
          lines: ['nouvelle version du portfolio en ligne : gregoiretinn.es'],
        },
      ],
      'entraide-code': [
        {
          author: 'shader_enjoyer',
          color: '#23a55a',
          time: '11:40',
          lines: ['git push --force un vendredi soir : non.'],
        },
      ],
      memes: [
        { author: 'pixel_pingouin', color: '#f0b232', time: '16:05', lines: ['« ça marche sur ma machine » 🖥️✨'] },
      ],
    },
  },
  {
    name: 'MMI',
    short: 'MMI',
    color: '#2f9e44',
    icon: 'images/screen/discord-mmi.webp',
    channels: ['infos', 'général', 'stages', 'design', 'détente'],
    voice: ['Salon vocal', 'Révisions'],
    messages: {
      général: [
        {
          author: 'margaux.ui',
          color: '#eb459e',
          time: '08:47',
          lines: ['qui a encore le lien du Figma du projet web ?'],
        },
        { author: 'greg', color: '#5865f2', avatar: 'avatar', time: '08:49', lines: ['je te l’envoie en privé'] },
        {
          author: 'tom_motion',
          color: '#f0b232',
          time: '09:30',
          lines: ['After Effects a planté 3 fois ce matin, record battu'],
        },
      ],
      infos: [
        {
          author: 'MMI Bot',
          color: '#5865f2',
          time: '08:00',
          lines: ['📌 Pensez à déposer votre convention de stage.'],
        },
      ],
      stages: [
        {
          author: 'tom_motion',
          color: '#f0b232',
          time: '13:10',
          lines: ['une agence cherche un stagiaire front, je partage'],
        },
      ],
      design: [{ author: 'margaux.ui', color: '#eb459e', time: '15:02', lines: ['vos avis sur ma palette ? 🎨'] }],
      détente: [
        { author: 'greg', color: '#5865f2', avatar: 'avatar', time: '18:30', lines: ['quelqu’un pour un café ?'] },
      ],
    },
  },
];

/** A photo at Discord's size in a channel, at most 400 × 220, set before it loads so the channel opens at its end. */
const photoSize = (width: number, height: number): string => {
  const scale = Math.min(1, 400 / width, 220 / height);
  return `width="${String(Math.round(width * scale))}" height="${String(Math.round(height * scale))}"`;
};

export const mount: MountApp = (context) => {
  const text = TEXT[context.locale];
  const servers = SERVERS;
  const main: [number, number, number, number] = [80, 36, 1060, 660];
  const { element, body } = frame({
    name: 'discord',
    rect: [490, 190, 300, 340],
    theme: 'dark',
    bar: 30,
    className: 'dc dc-splash',
  });
  body.innerHTML = `
    <div class="dc-loader">
      <span class="dc-loader-logo" style="${context.icon(11, 72)}"></span>
      <span data-dc-status>${text.updates}</span>
    </div>`;
  let server = 0;
  let channel = 'pet-pics';
  const timers: number[] = [];

  const draw = (): void => {
    const current = servers[server];
    if (!current) return;
    if (!current.channels.includes(channel)) channel = 'général';
    const messages = current.messages[channel] ?? [];
    body.innerHTML = `
      <div class="dc-title">Discord</div>
      <div class="dc-main">
        <nav class="dc-rail">
          <span class="dc-home"><i style="${context.icon(11, 30)}"></i></span>
          <span class="dc-sep"></span>
          ${servers
            .map(
              (item, index) =>
                `<span class="dc-server${index === server ? ' on' : ''}" data-dc-server="${String(index)}" style="${item.icon ? `background-image:url(${context.asset(item.icon)})` : `background-color:${item.color}`}">${item.icon ? '' : escape(item.short)}</span>`,
            )
            .join('')}
          <span class="dc-server add">+</span>
        </nav>
        <aside class="dc-channels">
          <div class="dc-server-name">${escape(current.name)}<span>⌄</span></div>
          <div class="dc-group">⌄ ${context.locale === 'fr' ? 'SALONS TEXTUELS' : 'TEXT CHANNELS'}</div>
          ${current.channels
            .map(
              (name) =>
                `<div class="dc-channel${name === channel ? ' on' : ''}" data-dc-channel="${escape(name)}"><i>#</i>${escape(name)}</div>`,
            )
            .join('')}
          <div class="dc-group">⌄ ${context.locale === 'fr' ? 'SALONS VOCAUX' : 'VOICE CHANNELS'}</div>
          ${current.voice.map((name) => `<div class="dc-channel"><i>🔊</i>${escape(name)}</div>`).join('')}
          <div class="dc-user"><span class="dc-avatar" style="background: center / cover url('${context.asset('images/screen/avatar.webp')}')"><i></i></span><span><b>greg</b><small>${text.online}</small></span><span class="dc-user-tools">🎙 🎧 ⚙</span></div>
        </aside>
        <section class="dc-chat">
          <div class="dc-chat-head"><i>#</i>${escape(channel)}</div>
          <div class="dc-messages" data-dc-messages>
            <div class="dc-welcome"><span class="dc-big">#</span><h2>${text.welcome(`#${escape(channel)}`)}</h2></div>
            ${messages
              .map(
                (message) => `
              <div class="dc-message">
                ${
                  message.avatar
                    ? `<span class="dc-avatar big" style="background:center/cover url('${context.asset(`images/screen/${message.avatar}.webp`)}')"></span>`
                    : `<span class="dc-avatar big" style="background:${message.color}">${escape(message.author.charAt(0).toUpperCase())}</span>`
                }
                <div><b style="color:${message.color}">${escape(message.author)}</b><small>${text.today} ${message.time}</small>
                ${message.lines.map((line) => `<p>${escape(line)}</p>`).join('')}
                ${message.image ? `<img class="dc-photo" src="${context.asset(`images/screen/discord/${message.image[0]}.webp`)}" ${photoSize(message.image[1], message.image[2])} alt="" decoding="async" />` : ''}</div>
              </div>`,
              )
              .join('')}
          </div>
          <div class="dc-input">⊕&nbsp;&nbsp;&nbsp;${escape(text.write(channel))}<span>🎁 GIF 😊</span></div>
        </section>
      </div>`;
    // The latest messages in view, as Discord opens a channel; the wheel scrolls back up.
    const list = body.querySelector<HTMLElement>('[data-dc-messages]');
    if (list) list.scrollTop = list.scrollHeight;
  };

  // The loading window, then the app at its own size.
  timers.push(
    window.setTimeout(() => {
      const status = body.querySelector('[data-dc-status]');
      if (status) status.textContent = text.starting;
    }, 900),
    window.setTimeout(() => {
      const [left, top, width, height] = main;
      element.classList.remove('dc-splash');
      Object.assign(element.style, {
        left: `${String(left)}px`,
        top: `${String(top)}px`,
        width: `${String(width)}px`,
        height: `${String(height)}px`,
      });
      draw();
    }, 1700),
  );

  body.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const next = target?.closest<HTMLElement>('[data-dc-server]')?.dataset.dcServer;
    const name = target?.closest<HTMLElement>('[data-dc-channel]')?.dataset.dcChannel;
    if (next !== undefined) {
      server = Number(next);
      draw();
    } else if (name) {
      channel = name;
      draw();
    }
  });

  return {
    element,
    dispose: () => {
      timers.forEach((timer) => {
        window.clearTimeout(timer);
      });
    },
  };
};
