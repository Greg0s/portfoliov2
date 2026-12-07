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

/** A text in both languages, or one that reads the same in both. */
type Text = string | [fr: string, en: string];

/** A message: its author, time and lines, a photo posted (path, width, height), the reactions under it. */
type Message = [author: Person, time: string, lines: Text[], extra?: Extra];

interface Extra {
  image?: [string, number, number];
  reactions?: [emoji: string, count: number][];
}

/** #pet-pics, open first (Grégoire's ask of 3 December 2026): pets' photos he chose, some as the authors' pictures. */
const PETS: Message[] = [
  [
    'pixel_pingouin',
    '08:41',
    [['il a trouvé son verre préféré 🍷', 'he found his favourite glass 🍷']],
    { image: ['cat-glass', 400, 232], reactions: [['😹', 6]] },
  ],
  [
    'shader_enjoyer',
    '08:57',
    [['le mien fait pareil mais à l’envers', 'mine does the same, upside down']],
    { image: ['bird-glass', 300, 300] },
  ],
  [
    'kiwi',
    '09:20',
    [['l’un des deux a abandonné la balade', 'one of them gave up on the walk']],
    { image: ['bulldogs', 320, 320], reactions: [['🥹', 4]] },
  ],
  ['shader_enjoyer', '09:22', [['le petit a tout compris', 'the little one gets it']]],
  ['tom_motion', '09:34', [['il a neigé cette nuit 🦔', 'it snowed last night 🦔']], { image: ['hedgedog', 300, 383] }],
  [
    'margaux.ui',
    '10:02',
    [['trouvé en sortant du métro 🥹', 'found on my way out of the metro 🥹']],
    { image: ['cat-hole', 300, 292], reactions: [['❤️', 9]] },
  ],
  ['pixel_pingouin', '10:04', [['tu l’as ramené ?? 👀', 'did you take him home?? 👀']]],
  ['margaux.ui', '10:05', [['il avait l’air très bien dans son trou', 'he looked very happy in his hole']]],
  [
    'greg',
    '10:15',
    [['moi quand le rendu Blender finit enfin', 'me when the Blender render finally ends']],
    { image: ['cat-surprised', 280, 350], reactions: [['😂', 7]] },
  ],
  [
    'kiwi',
    '10:16',
    [['la tête quand il voit qu’il a oublié la caméra 💀', 'the face when he sees he forgot the camera 💀']],
  ],
];

interface Server {
  name: string;
  short: string;
  color: string;
  icon?: string;
  /** The text channels: their French name is their key. */
  channels: Text[];
  voice: Text[];
  messages: Record<string, Message[]>;
}

/**
 * The servers of Grégoire's schools, where he stayed after graduating (Grégoire's ask of 4 December 2026: livelier
 * conversations, about his work and his projects as the site shows them, never as a student; translated in English).
 * The other people are made up.
 */
const SERVERS: Server[] = [
  {
    name: 'IMAC',
    short: 'IMAC',
    color: '#e8590c',
    icon: 'images/screen/discord-imac.webp',
    channels: [
      ['annonces', 'announcements'],
      ['général', 'general'],
      ['projets', 'projects'],
      ['entraide-code', 'code-help'],
      'memes',
      'pet-pics',
    ],
    voice: [['Général', 'General'], 'Afterwork'],
    messages: {
      'pet-pics': PETS,
      annonces: [
        [
          'IMAC Bot',
          '08:00',
          [
            [
              '📢 Les étudiants cherchent des stages : anciens, postez vos offres 🙏',
              '📢 Students are looking for internships: alumni, post your offers 🙏',
            ],
          ],
          { reactions: [['👀', 14]] },
        ],
        [
          'IMAC Bot',
          '08:01',
          [['🎓 Bravo à la nouvelle promo diplômée !', '🎓 Congrats to the newly graduated class!']],
          {
            reactions: [
              ['🎉', 23],
              ['❤️', 8],
            ],
          },
        ],
      ],
      général: [
        [
          'pixel_pingouin',
          '09:12',
          [['quelqu’un a réussi à faire marcher les ombres en WebGL ?', 'anyone got shadows working in WebGL?']],
        ],
        [
          'shader_enjoyer',
          '09:15',
          [
            ['oui, regarde la shadow map, et baisse le bias', 'yes, check the shadow map and lower the bias'],
            ['sinon tout est rayé', 'otherwise everything gets striped'],
          ],
        ],
        [
          'greg',
          '09:16',
          [['je confirme, ça m’a pris 2 h sur mon portfolio 😅', 'confirmed, it cost me 2 hours on my portfolio 😅']],
        ],
        [
          'pixel_pingouin',
          '09:21',
          [['bias à 0.005 et c’est réglé, merci 🙏', 'bias at 0.005 and it’s fixed, thanks 🙏']],
          { reactions: [['🙌', 2]] },
        ],
        ['kiwi', '10:03', [['afterwork des anciens jeudi, qui vient ?', 'alumni afterwork on Thursday, who’s in?']]],
        ['tom_motion', '10:05', [['si ma mise en prod passe d’ici là 👀', 'if my release goes out by then 👀']]],
        ['kiwi', '10:06', [['elle passera pas 🙂', 'it won’t 🙂']], { reactions: [['😂', 6]] }],
        ['greg', '10:12', [['je viens, je vous montre le portfolio 👀', 'I’m in, I’ll show you the portfolio 👀']]],
      ],
      projets: [
        [
          'greg',
          '14:22',
          [
            [
              'nouvelle version du portfolio en ligne : gregoiretinn.es',
              'new version of my portfolio is live: gregoiretinn.es',
            ],
          ],
          { reactions: [['🔥', 8]] },
        ],
        [
          'margaux.ui',
          '14:25',
          [['la planète au début 😍 c’est du three.js ?', 'the planet at the start 😍 is that three.js?']],
        ],
        [
          'greg',
          '14:27',
          [
            [
              'oui ! et va jusqu’au bureau à la fin, l’écran du PC marche 👀',
              'yes! and go all the way to the desk, the PC’s screen works 👀',
            ],
          ],
        ],
        [
          'tom_motion',
          '14:31',
          [['attends… il y a un Discord dans le Discord', 'wait… there’s a Discord inside the Discord']],
          {
            reactions: [
              ['🤯', 5],
              ['😂', 4],
            ],
          },
        ],
        [
          'shader_enjoyer',
          '15:10',
          [['trouvé la chanson du jour de Lyrix en 3 essais 🎵', 'got Lyrix’s song of the day in 3 tries 🎵']],
        ],
        [
          'greg',
          '15:12',
          [['pas mal ! essaie à plusieurs, c’est en temps réel', 'nice! try it with friends, it’s real time']],
        ],
        [
          'kiwi',
          '15:20',
          [
            ['What we play? m’a sauvé la soirée jeux d’hier', 'What we play? saved last night’s game night'],
            ['6 joueurs, zéro débat 🎮', '6 players, zero arguing 🎮'],
          ],
          { reactions: [['🎮', 3]] },
        ],
        [
          'pixel_pingouin',
          '16:02',
          [
            [
              'SNCF Wrapped : 9 000 km en train cette année, je savais pas 🚆',
              'SNCF Wrapped: 9,000 km by train this year, who knew 🚆',
            ],
          ],
        ],
        ['greg', '16:04', [['partage ta carte récap 😉', 'share your recap card 😉']]],
      ],
      'entraide-code': [
        [
          'shader_enjoyer',
          '11:40',
          [['git push --force un vendredi soir : non.', 'git push --force on a Friday night: no.']],
        ],
        ['tom_motion', '11:42', [['trop tard 🫠', 'too late 🫠']]],
        ['greg', '11:44', [['git reflog, tout n’est pas perdu', 'git reflog, all is not lost']]],
        [
          'tom_motion',
          '11:47',
          [['ça a marché. je te dois un café', 'it worked. I owe you a coffee']],
          { reactions: [['☕', 3]] },
        ],
        [
          'margaux.ui',
          '14:10',
          [['comment je centre une div dans une div dans une div 😩', 'how do I center a div in a div in a div 😩']],
        ],
        ['pixel_pingouin', '14:11', ['display: grid; place-items: center;', ['de rien', 'you’re welcome']]],
      ],
      // Memes Grégoire chose (4 December 2026).
      memes: [
        [
          'pixel_pingouin',
          '16:05',
          [['« ça marche sur ma machine » 🖥️✨', '“works on my machine” 🖥️✨']],
          { reactions: [['💀', 8]] },
        ],
        ['greg', '16:07', [['alors on livre ta machine', 'then we ship your machine']], { reactions: [['😂', 5]] }],
        [
          'tom_motion',
          '16:12',
          [['moi à 3 h du matin devant mon merge conflict', 'me at 3 am facing my merge conflict']],
          { image: ['meme-waterfall', 400, 197] },
        ],
        [
          'kiwi',
          '16:20',
          [
            ['le rendu Blender : 2 h restantes', 'Blender render: 2 hours left'],
            ['5 min plus tard : 4 h restantes', '5 minutes later: 4 hours left'],
          ],
        ],
        [
          'shader_enjoyer',
          '16:21',
          [['la barre de progression la plus honnête du monde', 'the most honest progress bar in the world']],
        ],
        [
          'margaux.ui',
          '16:34',
          [
            [
              'quand ton client et son concurrent ont choisi la même charte',
              'when your client and their competitor picked the same brand colours',
            ],
          ],
          { image: ['meme-matching-coats', 365, 440], reactions: [['😭', 7]] },
        ],
        [
          'pixel_pingouin',
          '16:48',
          [['c’est l’hiver, il fallait', 'it’s winter, she needed it']],
          { image: ['meme-cat-hat', 330, 440] },
        ],
        [
          'kiwi',
          '17:02',
          [['moi le lundi 9 h à la daily', 'me at Monday’s 9 am stand-up']],
          { image: ['meme-open-cat', 359, 440], reactions: [['😾', 5]] },
        ],
        [
          'greg',
          '17:15',
          [['après les 🔥 sur #projets', 'after the 🔥 in #projects']],
          { image: ['meme-nice-hat', 400, 373], reactions: [['😎', 6]] },
        ],
        [
          'tom_motion',
          '18:00',
          [['mise en prod du vendredi : faite.', 'Friday release: done. (« fin » = the end 🇫🇷)']],
          {
            image: ['meme-sel-fin', 214, 440],
            reactions: [
              ['🧂', 9],
              ['😂', 4],
            ],
          },
        ],
      ],
    },
  },
  {
    name: 'MMI',
    short: 'MMI',
    color: '#2f9e44',
    icon: 'images/screen/discord-mmi.webp',
    channels: [['infos', 'info'], ['général', 'general'], ['stages', 'internships'], 'design', ['détente', 'chill']],
    voice: [
      ['Salon vocal', 'Lounge'],
      ['Révisions', 'Study room'],
    ],
    messages: {
      infos: [
        [
          'MMI Bot',
          '08:00',
          [
            [
              '📌 Étudiants : pensez à déposer votre convention de stage.',
              '📌 Students: remember to hand in your internship agreement.',
            ],
          ],
        ],
        [
          'MMI Bot',
          '08:05',
          [
            [
              '🎪 Portes ouvertes samedi : les anciens, venez parler de vos métiers !',
              '🎪 Open day on Saturday: alumni, come and talk about your jobs!',
            ],
          ],
          { reactions: [['🙋', 4]] },
        ],
      ],
      général: [
        [
          'margaux.ui',
          '08:47',
          [['vous utilisez quoi pour vos maquettes au boulot ?', 'what do you all use for mock-ups at work?']],
        ],
        ['greg', '08:49', [['Figma, et Notion pour tout le reste', 'Figma, and Notion for everything else']]],
        ['margaux.ui', '08:51', [['pareil 🙏', 'same 🙏']]],
        [
          'tom_motion',
          '09:30',
          [
            [
              'After Effects a planté 3 fois ce matin, record battu',
              'After Effects crashed 3 times this morning, new record',
            ],
          ],
        ],
        [
          'greg',
          '09:33',
          [['Ctrl+S toutes les 5 min, la vraie leçon de MMI', 'Ctrl+S every 5 minutes, the real lesson of MMI']],
          { reactions: [['💯', 6]] },
        ],
        [
          'kiwi',
          '09:35',
          [['ou l’enregistrement auto, 2 min, de rien 😌', 'or autosave, 2 minutes, you’re welcome 😌']],
        ],
      ],
      stages: [
        [
          'tom_motion',
          '13:10',
          [
            [
              'une agence cherche un stagiaire front, je partage',
              'an agency is looking for a front-end intern, sharing',
            ],
          ],
        ],
        ['margaux.ui', '13:14', [['c’est sur combien de temps ?', 'how long is it?']]],
        ['tom_motion', '13:15', [['3 mois, je t’envoie l’annonce', '3 months, I’ll send you the offer']]],
        [
          'greg',
          '13:20',
          [['je relis vos CV si vous voulez 👀', 'happy to read your CVs if you want 👀']],
          { reactions: [['🙏', 3]] },
        ],
      ],
      design: [
        ['margaux.ui', '15:02', [['vos avis sur ma palette ? 🎨', 'thoughts on my palette? 🎨']]],
        [
          'greg',
          '15:06',
          [['le vert marche bien, je baisserais un peu le rose', 'the green works, I’d tone down the pink a bit']],
        ],
        ['margaux.ui', '15:07', [['vendu 💚', 'sold 💚']]],
        ['tom_motion', '15:15', [['et la police ?', 'and the font?']]],
        ['margaux.ui', '15:16', [['Inter, comme tout le monde', 'Inter, like everyone']], { reactions: [['😂', 4]] }],
      ],
      détente: [
        ['kiwi', '18:30', [['on cherche un jeu à 5 pour ce soir', 'looking for a game for 5 tonight']]],
        [
          'greg',
          '18:31',
          [['whatweplay.mintymoon.app, c’est fait pour ça 😉', 'whatweplay.mintymoon.app, made for that 😉']],
        ],
        ['kiwi', '18:40', [['trouvé, merci !', 'found one, thanks!']], { reactions: [['🎮', 3]] }],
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
  const say = (line: Text): string => (typeof line === 'string' ? line : line[context.locale === 'fr' ? 0 : 1]);
  const key = (name: Text): string => (typeof name === 'string' ? name : name[0]);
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
    if (!current.channels.some((name) => key(name) === channel)) channel = 'général';
    const label = say(current.channels.find((name) => key(name) === channel) ?? channel);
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
                `<div class="dc-channel${key(name) === channel ? ' on' : ''}" data-dc-channel="${escape(key(name))}"><i>#</i>${escape(say(name))}</div>`,
            )
            .join('')}
          <div class="dc-group">⌄ ${context.locale === 'fr' ? 'SALONS VOCAUX' : 'VOICE CHANNELS'}</div>
          ${current.voice.map((name) => `<div class="dc-channel"><i>🔊</i>${escape(say(name))}</div>`).join('')}
          <div class="dc-user"><span class="dc-avatar" style="background: center / cover url('${context.asset('images/screen/avatar.webp')}')"><i></i></span><span><b>greg</b><small>${text.online}</small></span><span class="dc-user-tools">🎙 🎧 ⚙</span></div>
        </aside>
        <section class="dc-chat">
          <div class="dc-chat-head"><i>#</i>${escape(label)}</div>
          <div class="dc-messages" data-dc-messages>
            <div class="dc-welcome"><span class="dc-big">#</span><h2>${text.welcome(`#${escape(label)}`)}</h2></div>
            ${messages
              .map(([author, time, lines, extra], index) => {
                const person: { color: string; avatar?: string } = PEOPLE[author];
                // A run of one author's messages under one header, as Discord groups them.
                const isSameAuthor = messages[index - 1]?.[0] === author;
                const avatar = person.avatar
                  ? `<span class="dc-avatar big" style="background:center/cover url('${context.asset(`images/screen/${person.avatar}.webp`)}')"></span>`
                  : `<span class="dc-avatar big" style="background:${person.color}">${escape(author.charAt(0).toUpperCase())}</span>`;
                return `
              <div class="dc-message${isSameAuthor ? ' follow' : ''}">
                ${isSameAuthor ? '<span class="dc-gap"></span>' : avatar}
                <div>${isSameAuthor ? '' : `<b style="color:${person.color}">${escape(author)}</b><small>${text.today} ${time}</small>`}
                ${lines.map((line) => `<p>${escape(say(line))}</p>`).join('')}
                ${extra?.image ? `<img class="dc-photo" src="${context.asset(`images/screen/discord/${extra.image[0]}.webp`)}" ${photoSize(extra.image[1], extra.image[2])} alt="" decoding="async" />` : ''}
                ${extra?.reactions ? `<div class="dc-reactions">${extra.reactions.map(([emoji, count]) => `<span>${emoji} ${String(count)}</span>`).join('')}</div>` : ''}</div>
              </div>`;
              })
              .join('')}
          </div>
          <div class="dc-input">⊕&nbsp;&nbsp;&nbsp;${escape(text.write(label))}<span>🎁 GIF 😊</span></div>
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
