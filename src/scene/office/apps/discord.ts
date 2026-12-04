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

/** The people of both servers: the same name colour and picture everywhere (`public/images/screen/<avatar>.webp`). */
const PEOPLE = {
  greg: { color: '#5865f2', avatar: 'avatar' },
  pixel_pingouin: { color: '#f0b232', avatar: 'discord/avatar-tabby' },
  shader_enjoyer: { color: '#23a55a', avatar: 'discord/avatar-peeking-cat' },
  kiwi: { color: '#eb459e', avatar: 'discord/avatar-frog-dog' },
  tom_motion: { color: '#f47b67', avatar: 'discord/avatar-orange-cat' },
  'margaux.ui': { color: '#00a8fc', avatar: 'discord/avatar-kitten' },
  'IMAC Bot': { color: '#5865f2' },
  'MMI Bot': { color: '#5865f2' },
} satisfies Record<string, { color: string; avatar?: string }>;

type Person = keyof typeof PEOPLE;

/** A message: its author, time and lines, a photo posted (path, width, height), the reactions under it. */
type Message = [author: Person, time: string, lines: string[], extra?: Extra];

interface Extra {
  image?: [string, number, number];
  reactions?: [emoji: string, count: number][];
}

/** #pet-pics, open first (Grégoire's ask of 3 December 2026): pets' photos he chose, some as the authors' pictures. */
const PETS: Message[] = [
  [
    'pixel_pingouin',
    '08:41',
    ['il a trouvé son verre préféré 🍷'],
    { image: ['cat-glass', 400, 232], reactions: [['😹', 6]] },
  ],
  ['shader_enjoyer', '08:57', ['le mien fait pareil mais à l’envers'], { image: ['bird-glass', 300, 300] }],
  ['kiwi', '09:20', ['l’un des deux a abandonné la balade'], { image: ['bulldogs', 320, 320], reactions: [['🥹', 4]] }],
  ['shader_enjoyer', '09:22', ['le petit a tout compris']],
  ['tom_motion', '09:34', ['il a neigé cette nuit 🦔'], { image: ['hedgedog', 300, 383] }],
  ['margaux.ui', '10:02', ['trouvé en sortant du métro 🥹'], { image: ['cat-hole', 300, 292], reactions: [['❤️', 9]] }],
  ['pixel_pingouin', '10:04', ['tu l’as ramené ?? 👀']],
  ['margaux.ui', '10:05', ['il avait l’air très bien dans son trou']],
  [
    'greg',
    '10:15',
    ['moi quand le rendu Blender finit enfin'],
    { image: ['cat-surprised', 280, 350], reactions: [['😂', 7]] },
  ],
  ['kiwi', '10:16', ['la tête quand il voit qu’il a oublié la caméra 💀']],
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

/**
 * French schools' servers: their channels stay in French in both languages. The people are made up (Grégoire's ask of
 * 4 December 2026: livelier conversations, about his own projects as the site shows them).
 */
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
        ['pixel_pingouin', '09:12', ['quelqu’un a réussi à faire marcher les ombres en WebGL ?']],
        ['shader_enjoyer', '09:15', ['oui, regarde la shadow map, et baisse le bias', 'sinon tout est rayé']],
        ['greg', '09:16', ['je confirme, j’ai passé 2 h dessus hier 😅']],
        ['pixel_pingouin', '09:21', ['bias à 0.005 et c’est réglé, merci 🙏'], { reactions: [['🙌', 2]] }],
        ['kiwi', '10:03', ['rendu du projet tutoré vendredi 18 h, n’oubliez pas']],
        ['tom_motion', '10:05', ['samedi 9 h c’est négociable ? 👀']],
        ['kiwi', '10:06', ['non 🙂'], { reactions: [['😂', 6]] }],
        ['margaux.ui', '12:31', ['qui descend manger ? 🍜']],
        ['greg', '12:32', ['j’arrive, je push et je descends']],
      ],
      annonces: [
        ['IMAC Bot', '08:00', ['📢 Le planning des soutenances est en ligne.'], { reactions: [['👀', 14]] }],
        [
          'IMAC Bot',
          '08:01',
          ['🎓 Dépôt des projets tutorés : vendredi 18 h, une archive par groupe.'],
          {
            reactions: [
              ['✅', 11],
              ['😭', 5],
            ],
          },
        ],
      ],
      projets: [
        ['greg', '14:22', ['nouvelle version du portfolio en ligne : gregoiretinn.es'], { reactions: [['🔥', 8]] }],
        ['margaux.ui', '14:25', ['la planète au début 😍 c’est du three.js ?']],
        ['greg', '14:27', ['oui ! et va jusqu’au bureau à la fin, l’écran du PC marche 👀']],
        [
          'tom_motion',
          '14:31',
          ['attends… il y a un Discord dans le Discord'],
          {
            reactions: [
              ['🤯', 5],
              ['😂', 4],
            ],
          },
        ],
        ['shader_enjoyer', '15:10', ['trouvé la chanson du jour de Lyrix en 3 essais 🎵']],
        ['greg', '15:12', ['pas mal ! ce soir partie à plusieurs, c’est en temps réel']],
        [
          'kiwi',
          '15:20',
          ['What we play? m’a sauvé la soirée jeux d’hier', '6 joueurs, zéro débat 🎮'],
          { reactions: [['🎮', 3]] },
        ],
        ['pixel_pingouin', '16:02', ['SNCF Wrapped : 9 000 km en train cette année, je savais pas 🚆']],
        ['greg', '16:04', ['partage ta carte récap 😉']],
      ],
      'entraide-code': [
        ['shader_enjoyer', '11:40', ['git push --force un vendredi soir : non.']],
        ['tom_motion', '11:42', ['trop tard 🫠']],
        ['greg', '11:44', ['git reflog, tout n’est pas perdu']],
        ['tom_motion', '11:47', ['ça a marché. je te dois un café'], { reactions: [['☕', 3]] }],
        ['margaux.ui', '14:10', ['comment je centre une div dans une div dans une div 😩']],
        ['pixel_pingouin', '14:11', ['display: grid; place-items: center;', 'de rien']],
      ],
      memes: [
        ['pixel_pingouin', '16:05', ['« ça marche sur ma machine » 🖥️✨'], { reactions: [['💀', 8]] }],
        ['greg', '16:07', ['alors on livre ta machine'], { reactions: [['😂', 5]] }],
        ['kiwi', '16:20', ['le rendu Blender : 2 h restantes', '5 min plus tard : 4 h restantes']],
        ['shader_enjoyer', '16:21', ['la barre de progression la plus honnête du monde']],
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
        ['margaux.ui', '08:47', ['qui a encore le lien du Figma du projet web ?']],
        ['greg', '08:49', ['je te l’envoie en privé']],
        ['margaux.ui', '08:51', ['merci 🙏']],
        ['tom_motion', '09:30', ['After Effects a planté 3 fois ce matin, record battu']],
        ['greg', '09:33', ['Ctrl+S toutes les 5 min, la vraie leçon de MMI'], { reactions: [['💯', 6]] }],
        ['kiwi', '09:35', ['ou l’enregistrement auto, 2 min, de rien 😌']],
      ],
      infos: [
        ['MMI Bot', '08:00', ['📌 Pensez à déposer votre convention de stage.']],
        [
          'MMI Bot',
          '08:05',
          ['🎪 Portes ouvertes samedi : on cherche des volontaires pour présenter les projets.'],
          { reactions: [['🙋', 4]] },
        ],
      ],
      stages: [
        ['tom_motion', '13:10', ['une agence cherche un stagiaire front, je partage']],
        ['margaux.ui', '13:14', ['c’est sur combien de temps ?']],
        ['tom_motion', '13:15', ['3 mois, je t’envoie l’annonce']],
        ['greg', '13:20', ['je relis vos CV si vous voulez 👀'], { reactions: [['🙏', 3]] }],
      ],
      design: [
        ['margaux.ui', '15:02', ['vos avis sur ma palette ? 🎨']],
        ['greg', '15:06', ['le vert marche bien, je baisserais un peu le rose']],
        ['margaux.ui', '15:07', ['vendu 💚']],
        ['tom_motion', '15:15', ['et la police ?']],
        ['margaux.ui', '15:16', ['Inter, comme tout le monde'], { reactions: [['😂', 4]] }],
      ],
      détente: [
        ['greg', '18:30', ['quelqu’un pour un café ?']],
        ['kiwi', '18:31', ['à 18 h 30 ? 😅']],
        ['greg', '18:31', ['un déca alors']],
        ['tom_motion', '18:33', ['j’arrive'], { reactions: [['☕', 3]] }],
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
              .map(([author, time, lines, extra], index) => {
                const person: { color: string; avatar?: string } = PEOPLE[author];
                // A run of one author's messages under one header, as Discord groups them.
                const follows = messages[index - 1]?.[0] === author;
                const avatar = person.avatar
                  ? `<span class="dc-avatar big" style="background:center/cover url('${context.asset(`images/screen/${person.avatar}.webp`)}')"></span>`
                  : `<span class="dc-avatar big" style="background:${person.color}">${escape(author.charAt(0).toUpperCase())}</span>`;
                return `
              <div class="dc-message${follows ? ' follow' : ''}">
                ${follows ? '<span class="dc-gap"></span>' : avatar}
                <div>${follows ? '' : `<b style="color:${person.color}">${escape(author)}</b><small>${text.today} ${time}</small>`}
                ${lines.map((line) => `<p>${escape(line)}</p>`).join('')}
                ${extra?.image ? `<img class="dc-photo" src="${context.asset(`images/screen/discord/${extra.image[0]}.webp`)}" ${photoSize(extra.image[1], extra.image[2])} alt="" decoding="async" />` : ''}
                ${extra?.reactions ? `<div class="dc-reactions">${extra.reactions.map(([emoji, count]) => `<span>${emoji} ${String(count)}</span>`).join('')}</div>` : ''}</div>
              </div>`;
              })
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
