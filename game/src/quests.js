// quests.js — campaign content: named cast, dialogue with real stances,
// and the mission/side-quest state machine (doc 02, doc 05).
// Every decision here writes a flag or a reputation axis — no decorative choices.
import { State, rep, repRegard, gainSkill, addJournal, addCodex, bus, TOD, Weather, clamp, AudioHooks } from './core.js';

// ---------------------------------------------------------------- helpers
export const F = (k, v = true) => (State.flags[k] = v);
export const has = (k) => !!State.flags[k];

export function startQuest(id) {
  if (State.quests[id]) return;
  State.quests[id] = { id, state: 'active', step: 0, title: QUESTS[id].title };
  addJournal(QUESTS[id].title, QUESTS[id].steps[0].text, 'quest begun');
  bus.emit('quest', { id, title: QUESTS[id].title, step: 0 });
  bus.emit('toast', { text: `New task — ${QUESTS[id].title}`, kind: 'good' });
  AudioHooks.fire('UI', 'quest_new');
}
export function advanceQuest(id, step) {
  const q = State.quests[id]; if (!q) return;
  q.step = step;
  const def = QUESTS[id];
  if (step >= def.steps.length) {
    q.state = 'done';
    addJournal(def.title, def.completeText || 'Done.', 'quest closed');
    bus.emit('toast', { text: `Closed — ${def.title}`, kind: 'good' });
    AudioHooks.fire('UI', 'quest_done');
    def.onComplete?.();
  } else {
    addJournal(def.title, def.steps[step].text, 'quest advanced');
    bus.emit('toast', { text: def.steps[step].text });
  }
  bus.emit('quest', { id, step });
}

// ---------------------------------------------------------------- quest data
export const QUESTS = {
  m1: {
    title: 'A Small Ledger',
    steps: [
      { text: 'Speak with Abū Sulaymān at the clinic.', target: 'clinic' },
      { text: 'Carry the sealed ledger to Rāshid at the market — before the gate bell.', target: 'market' },
      { text: 'Return word to Abū Sulaymān.', target: 'clinic' },
    ],
    completeText: 'The ledger is delivered. Abū Sulaymān says nothing about the second column, but he writes something down.',
    onComplete() { gainSkill('negotiation', 'You carried a message and did not read it.'); },
  },
  m2: {
    title: 'The Physician\u2019s Round',
    steps: [
      { text: 'Treat three patients at the clinic before dusk.', target: 'clinic' },
      { text: 'Speak with Sister Yolande at the hospice outside the north wall.', target: 'hospice' },
    ],
    completeText: 'Three patients breathe easier. One does not. Yolande writes the name down, because someone should.',
    onComplete() { gainSkill('exploration', 'You found the hospice without a map.'); },
  },
  m3: {
    title: 'What the Wall Remembers',
    steps: [
      { text: 'Find Umm Ilyās at the mason\u2019s workshop.', target: 'workshop' },
      { text: 'Enter the Old Pool cistern and find Samīr.', target: 'cistern' },
      { text: 'Splint his leg, then bring him out.', target: 'cistern' },
      { text: 'Tell Umm Ilyās her apprentice is alive.', target: 'workshop' },
    ],
    completeText: 'Samīr is alive and the tunnel is mapped. Whatever happens to this city later, you will know a way through it.',
    onComplete() { State.flags.TunnelMapped = true; addCodex('cistern', 'The Old Pool cistern ✦', 'A vaulted cistern of Roman–Byzantine fabric, patched and re-patched. The junction beneath the dyers\u2019 lane connects three chambers. The city lives on this water and forgets it daily.', 'Fiction'); },
  },
  q1: {
    title: 'Water at the Third Hour',
    steps: [
      { text: 'The well rope has been cut. Ask at the well who did it.', target: 'well' },
      { text: 'Find the boy the water carrier described — near the market.', target: 'market' },
      { text: 'Decide what to do about him.', target: 'market' },
    ],
    completeText: 'You made a judgement at a well. The lane will remember it longer than you expect.',
  },
  q2: {
    title: 'A Name on the Wall',
    steps: [
      { text: 'An old woman wants a name scratched off the conscription list on the wall.', target: 'wall' },
      { text: 'The name is not her son\u2019s. Find out whose it is.', target: 'market' },
    ],
    completeText: 'The list has a new gap in it. Someone will be looking for who made it.',
  },
};

// ---------------------------------------------------------------- dialogue
// Each node: {text, options:[{label, hint, run(), next}]}
// `hint` is a stance, not a morality label (doc 02 §5).

const node = (text, options) => ({ text, options });
const opt = (label, hint, run, next) => ({ label, hint, run, next });

export function dialogueFor(id, ctx) {
  const npc = ctx.npc;
  const p = State.player;
  switch (id) {
    // ------------------------------------------------ Abū Sulaymān
    case 'abu': {
      if (!has('m1_ledgerTaken') && !State.quests.m1) {
        return node(
          'You are late, and you are carrying someone else\u2019s fever on your sleeve. Sit. — He is grinding something that smells of myrrh and old paper.',
          [
            opt('Listen.', 'Defer', () => { startQuest('m1'); }, 'abu_task'),
            opt('I was helping at the hospice.', 'Clarify', () => { State.flags.toldTruth = true; rep('standing', 1, 'You told your master the truth plainly.'); }, 'abu_task'),
            opt('Does it matter why I was late?', 'Refuse', () => { repRegard('dyers', 2, 'You refused to be scolded in the street.'); }, 'abu_task'),
          ]);
      }
      if (has('m1_ledgerTaken') && !has('m1_delivered')) {
        return node('The seal is not broken. Good. Rāshid will try to make you open it — he is not a bad man, he is a curious one. There is a difference, and it will matter to you one day.',
          [opt('I will go.', 'Defer', null, null)]);
      }
      if (has('m1_delivered') && !has('m1_done')) {
        return node('Delivered? Then listen. The second column of that ledger is wrong. Not a copying error — a lie with a number in it. I am too old to chase it. You are not.',
          [
            opt('I will look into it.', 'Clarify', () => { advanceQuest('m1', 3); F('m1_done'); addCodex('ledger', 'The second column', 'Grain shipments recorded at the customs house that never reached the garrison stores. The discrepancy is consistent across four months — which means someone with access to both books.', 'Reconstructed'); }, null),
            opt('That is not my business.', 'Refuse', () => { advanceQuest('m1', 3); F('m1_done'); rep('reliability', -2, 'You declined a task your master set you.'); }, null),
          ]);
      }
      // the M1 hand-in is where triage is taught: treatment, not combat (doc 01 §18)
      if (has('m1_done') && !has('triage_taught')) {
        return node('Sit. Before you go chasing columns of numbers — hands. A fever is not an enemy, it is a conversation. Cool the body, give it water, and watch the breathing. Three patients are waiting in the back room. Triage them: the loudest is not always the sickest.',
          [
            opt('Show me how.', 'Defer', () => {
              F('triage_taught'); startQuest('m2');
              addCodex('triage', 'Triage', 'Order of treatment by survivability, not by noise. The physician\u2019s rule in this clinic: the quiet ones die first.', 'Reconstructed');
            }, null),
            opt('I know how to set a bone.', 'Clarify', () => { F('triage_taught'); startQuest('m2'); gainSkill('exploration', 'You asserted what you already knew.'); }, null),
          ]);
      }
      if (!State.quests.m2) {
        return node('Three patients today. The hospice has more, and no money. Go where the need is loudest, and write down the names of the ones you cannot help.',
          [opt('Which first?', 'Clarify', () => { startQuest('m2'); }, null),
           opt('I will go to the hospice.', 'Defer', () => { startQuest('m2'); }, null)]);
      }
      if (!State.quests.m3) {
        return node('Umm Ilyās the mason was here. Her apprentice has not come home and she is talking about the cisterns. Go. A boy in a cistern is worth more than a lecture from me.',
          [opt('I will find him.', 'Defer', () => { startQuest('m3'); }, null)]);
      }
      return node('Go on. The day is not getting cooler.', [opt('Leave.', '', null, null)]);
    }

    // ------------------------------------------------ Rāshid (market broker)
    case 'rashid': {
      if (State.quests.m1 && !has('m1_delivered')) {
        return node('A sealed ledger and a boy who has walked across the whole city to bring it. Put it down. — He does not look at the ledger. He looks at your hands.',
          [
            opt('It is sealed. I have not read it.', 'Clarify', () => {
              F('m1_delivered'); advanceQuest('m1', 2);
              rep('credit', 6, 'You honoured a seal when nobody would have known.');
              addJournal('Rāshid', 'He said: "A man who does not open a letter is either honest or afraid. I will take either."', 'market');
            }, 'rashid_after'),
            opt('What is in the second column?', 'Clarify', () => {
              F('m1_delivered'); F('askedSecondColumn'); advanceQuest('m1', 2);
              rep('credit', 2, 'You asked the right question at the wrong time.');
              gainSkill('negotiation', 'You asked a broker a direct question.');
            }, 'rashid_second'),
            opt('Break the seal and show him.', 'Refuse', () => {
              F('m1_delivered'); F('brokeSeal'); advanceQuest('m1', 2);
              rep('credit', -4, 'You opened a sealed letter in front of a broker.');
              rep('standing', -2, 'Word of a broken seal travels.');
              addJournal('Rāshid', 'He read it, smiled, and said: "Now we are both criminals. That is a kind of friendship."', 'market');
            }, 'rashid_broke'),
          ]);
      }
      if (State.quests.m1 && has('m1_delivered')) {
        return node('Still here? Go and tell your master what he already suspects.', [opt('Leave.', '', null, null)]);
      }
      if (State.quests.m2 && !has('m2_yolande')) {
        return node('You want the hospice? It is outside the north wall, past the leper house, where the ground smells of thyme. Take the gate before the bell or sleep in the ditch.',
          [opt('Thank you.', '', null, null)]);
      }
      return node('Everything is dear this month. Including advice. But for you — free.', [opt('Leave.', '', null, null)]);
    }

    // ------------------------------------------------ Sister Yolande
    case 'yolande': {
      if (State.quests.m2 && !has('m2_yolande')) {
        return node('You are the physician\u2019s boy. Good. I have forty patients, three nuns, and a quartermaster who thinks poppy is a luxury. Tell me which of those you would like to solve.',
          [
            opt('Show me the patients.', 'Defer', () => { F('m2_yolande'); advanceQuest('m2', 1); }, null),
            opt('Who is stealing the poppy?', 'Clarify', () => {
              F('m2_yolande'); F('knowsPoppy'); advanceQuest('m2', 1);
              rep('trust', 2, 'You asked a hard question instead of a polite one.');
            }, null),
            opt('I cannot help forty people.', 'Refuse', () => {
              F('m2_yolande');
              repRegard('hospice', -6, 'You said out loud what everyone was thinking.');
            }, null),
          ]);
      }
      if (has('m2_yolande')) {
        return node('The one in the third bed will not last the week. I have written his name. Someone should.',
          [opt('His name?', 'Clarify', () => { addCodex('third_bed', 'The third bed', 'A man of about fifty, a porter, no family in the city. His name is Yūsuf ibn Salīm ✦. He is not a quest. He is a person who is dying.', 'Fiction'); }, null),
           opt('Leave.', '', null, null)]);
      }
      return node('A hospice is a place where the arithmetic is always against you. Come back when you can bring bandages.', [opt('Leave.', '', null, null)]);
    }

    // ------------------------------------------------ Umm Ilyās
    case 'umm': {
      if (State.quests.m3 && !has('m3_spoken')) {
        return node('My apprentice went down into the Old Pool three days ago for lime to sell, and has not come up. The watch will not go in. The cistern is under the Ḥaram approach — do not touch the upper chambers. Will you go?',
          [
            opt('I will find him.', 'Defer', () => { F('m3_spoken'); advanceQuest('m3', 1); repRegard('artisans', 4, 'You agreed to go into the dark for a stranger.'); }, null),
            opt('Why did you not go yourself?', 'Clarify', () => { F('m3_spoken'); F('askedUmm'); advanceQuest('m3', 1); }, null),
            opt('That is the watch\u2019s work, not mine.', 'Refuse', () => { repRegard('artisans', -8, 'You refused a mason in front of her apprentices.'); }, null),
          ]);
      }
      if (has('m3_rescued') && !has('m3_done')) {
        return node('He is alive. — She does not thank you. She takes his face in both hands and looks at it for a long time, the way a mason looks at a stone before cutting it.',
          [opt('He will limp for a month.', 'Clarify', () => { F('m3_done'); advanceQuest('m3', 4); repRegard('artisans', 10, 'You brought her apprentice back alive.'); }, null),
           opt('He was stealing lime.', 'Refuse', () => { F('m3_done'); advanceQuest('m3', 4); repRegard('artisans', 2, 'You told the truth about her apprentice.'); rep('standing', -1, 'You were honest at someone else\u2019s expense.'); }, null)]);
      }
      return node('The wall by the east gate is cracking again. The city pays for it in the spring, and forgets in the summer.', [opt('Leave.', '', null, null)]);
    }

    // ------------------------------------------------ the well
    case 'well': {
      if (!State.quests.q1) {
        return node('The rope is cut, clean through, and a water carrier is shouting at nobody in particular. He turns to you because you are the only person standing still.',
          [
            opt('Who would cut a well rope?', 'Clarify', () => { startQuest('q1'); }, 'q1_more'),
            opt('I have my own water.', 'Refuse', () => { repRegard('dyers', -3, 'You walked away from a dry well.'); }, null),
          ]);
      }
      if (State.quests.q1 && State.quests.q1.state === 'active') {
        return node('The carrier says a boy was seen with a new rope, selling it two lanes over. He is frightened of what he has started.',
          [opt('I will find him.', '', null, null)]);
      }
      return node('The water tastes of iron today. It always does after the wind.', [opt('Draw water.', '', null, null)]);
    }

    // ------------------------------------------------ the boy
    case 'boy': {
      if (State.quests.q1 && !has('q1_found')) {
        return node('It was not mine. The rope. I found it. My mother sells water and the other carrier takes her customers — so I cut his rope. I did not think it would matter.',
          [
            opt('You will tell the carrier yourself.', 'Clarify', () => {
              F('q1_found'); advanceQuest('q1', 2);
              repRegard('dyers', 6, 'You made a boy own what he did, gently.');
              gainSkill('negotiation', 'You resolved a dispute without the watch.');
            }, null),
            opt('Give me the rope money and I will say nothing.', 'Refuse', () => {
              F('q1_found'); advanceQuest('q1', 2);
              State.player.dirham += 3;
              repRegard('dyers', -4, 'You took a boy\u2019s coins at a well.');
            }, null),
            opt('Say nothing. Walk away.', 'Defer', () => {
              F('q1_found'); advanceQuest('q1', 2);
              repRegard('dyers', -1, 'You let a small wrong stand.');
            }, null),
          ]);
      }
      return node('He watches you the way children watch a dog they are not sure of.', [opt('Leave.', '', null, null)]);
    }

    // ------------------------------------------------ ordinary townsfolk
    default: {
      const g = npc?.dialogue?.greeting || 'Peace be upon you.';
      const opts = [opt('Peace be upon you.', 'Defer', () => {
        if (Math.random() < 0.35) repRegard('dyers', 1, 'You greeted a stranger properly.');
      }, null)];
      if (State.player.dirham >= 3 && npc?.role === 'vendor') {
        opts.unshift(opt('What are you selling?', 'Clarify', () => { bus.emit('open-shop', { npc }); }, null));
      }
      opts.push(opt('Leave.', '', null, null));
      return node(g, opts);
    }
  }
}
