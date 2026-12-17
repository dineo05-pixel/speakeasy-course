// SpeakEasy course content, extracted from SpeakEasy_Course_Build_v1.story

export const PEOPLE = {
  tom: { name: 'Tom Reid', short: 'Tom', city: 'London', role: 'Program manager · London', accent: 'British English · Chairperson', intro: 'VO-0-4-tom' },
  anna: { name: 'Anna Kowalska', short: 'Anna', city: 'Warsaw', role: 'Developer · Warsaw', accent: 'Polish-accented English', intro: 'VO-0-4-anna' },
  hiroshi: { name: 'Hiroshi Sato', short: 'Hiroshi', city: 'Tokyo', role: 'Project manager · Tokyo', accent: 'Japanese-accented English', intro: 'VO-0-4-hiroshi-full' },
  mike: { name: 'Mike Brennan', short: 'Mike', city: 'Dallas', role: 'Finance lead · Dallas', accent: 'Southern US English', intro: 'VO-0-4-mike-full' },
  priya: { name: 'Priya Nair', short: 'Priya', city: 'Bengaluru', role: 'Test lead · Bengaluru', accent: 'Indian English', intro: 'VO-0-4-priya-full' },
  callum: { name: 'Callum Fraser', short: 'Callum', city: 'Edinburgh', role: 'Account manager · Edinburgh', accent: 'Scottish English', intro: 'VO-0-4-callum-full' },
  laura: { name: 'Laura Bianchi', short: 'Laura', city: 'Milan', role: 'Operations coordinator · Milan', accent: "That's you. You'll give the Milan update", intro: null },
}
export const ORDER = ['tom', 'anna', 'hiroshi', 'mike', 'priya', 'callum', 'laura']

export const NOTES = [
  'Migration: 80% done',
  'Testing: 1 week behind; still no system access from IT',
  'Need: access by Friday, then testing done by 12 Dec',
  'Last year: skipped retest, customers charged twice, 2-week fix',
]

export const REFLECTION = [
  'When someone spoke fast',
  'When I gave my update',
  "When someone asked me something I didn't know",
  'When I disagreed with someone senior',
  "At the end, when actions weren't clear",
]

export const MOVES = ['Give your update', 'Check what you heard', 'Buy time', 'Push back', 'Wrap up']
export const MOVE_SHORT = ['Update', 'Clarify', 'Buy time', 'Push back', 'Wrap-up']
export const MOVE_HARD = ['giving your update', 'checking what you heard', 'buying time', 'pushing back', 'wrapping up']
export const DESC = {
  A: ['Main point first', 'Checked what Mike meant', 'Holding answer with a time', 'Raised the risk politely', 'Confirmed actions and owners'],
  B: ['Told events in order', 'Asked Mike to repeat', 'No time to come back', 'Stayed silent', 'Left questions for email'],
  C: ['Apologised, played it down', 'Said yes without checking', 'Guessed the number', "Said 'bad idea'", 'Left without checking'],
}
export const JOB_AID = [
  ['Update', 'The main point is… · Where we are: … · What we need: …'],
  ['Clarify', "Can I check I've understood? · So you're saying…? · Sorry, what do you mean by…?"],
  ['Buy time', "Let me check and come back to you by… · I don't want to give you the wrong number. · Is that in time for…?"],
  ['Push back', "I see why that's attractive, but… · My concern is… · Could we… instead?"],
  ['Wrap-up', "Can I quickly confirm my actions? · So I'll… by…, and you'll… · Is that right?"],
]
export const SHEETS = [
  'SpeakEasy_Phrase_Sheet_Give_your_update.pdf',
  'SpeakEasy_Phrase_Sheet_Check_what_you_heard.pdf',
  'SpeakEasy_Phrase_Sheet_Buy_time.pdf',
  'SpeakEasy_Phrase_Sheet_Push_back_politely.pdf',
  'SpeakEasy_Phrase_Sheet_Wrap_up.pdf',
]

const clip = (file, who) => ({ file, who })

// Each decision point: call moment -> decision -> consequence (A/B/C)
// Consequence kinds: 'call' (call + coach) or 'chat' (call moment -> chat -> chat + coach)
export const DPS = [
  {
    scene: 'Scene 1 · Laura’s update',
    callTitle: 'Call in progress',
    call: [clip('VO-1-1-tom-a', 'tom'), clip('VO-1-1-hiroshi', 'hiroshi')],
    transcript: [
      ['Tom', "Morning, everyone. Let's start with Tokyo. Hiroshi?"],
      ['Hiroshi', "Thank you. The main point: Tokyo is on track. Supplier testing finished on Friday. Next step: we start the pilot on Monday. One risk: shipping costs are up 8%. I'll send the figures today."],
      ['Tom', "Thanks, Hiroshi. Clear as always. Laura, over to you. How's Milan looking?"],
    ],
    worked: true,
    prompt: 'Everyone is waiting. How do you start your update?',
    choices: {
      A: '"Sure. The main point: testing is one week behind. Migration is 80% done, but we still don\'t have system access from IT. If we get it by Friday, we finish testing by 12 December."',
      B: '"OK, so on Monday we started the migration, and on Tuesday we met IT about the access, and they said they needed a form, and then on Wednesday…"',
      C: '"Sorry, my English is not very good. Um… we have some small problems with the testing. But we\'re working on it."',
    },
    out: {
      A: { kind: 'call', clips: [clip('VO-1-2-laura-A', 'laura'), clip('VO-1-3A-hiroshi', 'hiroshi'), clip('VO-1-3A-tom', 'tom')], delta: [20, 15, 15],
        heading: 'Strong start.', body: 'You gave the main point first, then the status, then what you need. On a call, people listen for the headline. Because you named the blocker and a date, Tom could act straight away.',
        phrases: ['The main point is…', 'Where we are: …', 'What we need: …', "If we get X by Friday, we'll…"] },
      B: { kind: 'call', clips: [clip('VO-1-2-laura-B', 'laura'), clip('VO-1-3B-mike', 'mike'), clip('VO-1-3B-laura', 'laura'), clip('VO-1-3B-tom', 'tom')], delta: [-10, -10, -10],
        heading: 'You lost the room.', body: 'Telling events in order works in a report, but on a call people wait for the point and stop listening. Mike interrupted, and the IT problem went offline without an owner.',
        phrases: ["To make a long story short, we're one week behind."] },
      C: { kind: 'call', clips: [clip('VO-1-2-laura-C', 'laura'), clip('VO-1-3C-tom', 'tom'), clip('VO-1-3C-laura', 'laura'), clip('VO-1-3C-mike', 'mike')], delta: [-15, -15, -20],
        heading: 'The risk stayed hidden.', body: "Opening with an apology tells the room to expect less, and 'small problems' made a one-week delay sound unimportant. Colleagues judge your clarity, not your accent.",
        phrases: ["We're one week behind because…"] },
    },
  },
  {
    scene: 'Scene 2 · Mike’s fast question',
    callTitle: "Mike's fast question",
    call: [clip('VO-2-1-mike', 'mike')],
    transcript: [['Mike', 'Laura, quick one. If IT drags their feet past Friday, are we looking at pushing go-live, or can you guys make up the slack on your end?']],
    prompt: "You caught 'Friday' and 'go-live', but not the rest. What do you say?",
    choices: {
      A: '"Sorry, Mike, can I check I\'ve understood? You\'re asking: if IT is late, does go-live move, or can Milan catch up?"',
      B: '"Sorry, Mike, could you say that again, please? I didn\'t quite understand the question."',
      C: '"Yes, yes, no problem, Mike. We\'ll manage it on our side."',
    },
    out: {
      A: { kind: 'call', clips: [clip('VO-2-2-laura-A', 'laura'), clip('VO-2-3A-mike-a', 'mike'), clip('VO-2-3A-laura', 'laura'), clip('VO-2-3A-mike-b', 'mike')], delta: [20, 10, 10],
        heading: 'Good check.', body: 'Paraphrasing shows you listened and lets Mike correct you. It works whether the problem is a word, a phrase or the meaning.',
        phrases: ["Can I check I've understood?", "So you're saying…?", 'What do you mean by…?'] },
      B: { kind: 'call', clips: [clip('VO-2-2-laura-B', 'laura'), clip('VO-2-3B-2-1-mike', 'mike')], delta: [5, -5, -5],
        heading: 'Half right.', body: "Asking to repeat helps when you didn't hear. You did hear; the idioms were the problem, so Mike said the same words again, just as fast. Ask about the phrase instead.",
        phrases: ['Sorry, what do you mean by "drag their feet"?'] },
      C: { kind: 'call', clips: [clip('VO-2-2-laura-C', 'laura'), clip('VO-2-3C-callum', 'callum'), clip('VO-2-3C-tom', 'tom')], delta: [-20, -10, -20],
        heading: 'A question became a promise.', body: 'Saying yes to avoid interrupting feels polite, but now the client thinks Milan will catch up. Fast speakers rarely mind a quick check; it saves them time too.',
        phrases: ["Can I check I've understood?"] },
    },
  },
  {
    scene: 'Scene 3 · Priya’s question',
    callTitle: "Priya's question",
    call: [clip('VO-3-1-priya', 'priya')],
    transcript: [['Priya', 'Laura, one from testing. How many test cases are still open in Milan? I need the number for the client report today.']],
    prompt: "You don't have that number. What do you say?",
    choices: {
      A: '"Good question. I don\'t have the exact number with me, and I don\'t want to guess. I\'ll check and email you within the hour. Is that in time?"',
      B: '"Um… I\'m not sure about the number right now. Maybe I can check it later and let you know."',
      C: '"Er… about fifty, I think. Maybe a few more, but it\'s around fifty open cases."',
    },
    out: {
      A: { kind: 'call', clips: [clip('VO-3-2-laura-A', 'laura'), clip('VO-3-3A-priya', 'priya')], delta: [10, 15, 10],
        heading: 'Trust protected.', body: 'You acknowledged the question, said what you could, and gave a time. A holding answer is a commitment, not an excuse.',
        phrases: ['Let me check and come back to you by…', "I don't want to give you the wrong number.", 'Is that in time for…?'] },
      B: { kind: 'call', clips: [clip('VO-3-2-laura-B', 'laura'), clip('VO-3-3B-priya', 'priya'), clip('VO-3-3B-laura', 'laura')], delta: [0, -10, -5],
        heading: 'No commitment, no plan.', body: "'Maybe later' leaves Priya without a time, so she has to chase you. Add when you'll answer.",
        phrases: ["I'll check and send it by 11:00."] },
      C: { kind: 'chat', clips: [clip('VO-3-2-laura-C', 'laura'), clip('VO-3-3C-priya', 'priya')], delta: [-10, -20, -20],
        momentTranscript: [['Laura (you)', '"Uh… about fifty, I think. Maybe a few more, but it\'s around fifty open cases."'], ['Priya', '"Fifty. OK, thanks."']],
        momentCallout: 'Priya took your guess. See what happens next.',
        divider: 'Later that day', messages: [['Priya Nair · 16:20', 'priya', 'Laura, your team says 112 cases are open, not 50. The report has already gone to the client.']],
        heading: 'A guess became a fact.', body: "Inventing a number avoids an awkward pause now, but it went into the client report. Saying 'I'll check' sounds far more professional than a wrong figure.",
        phrases: ['Let me check and come back to you.'] },
    },
  },
  {
    scene: 'Scene 4 · Mike’s proposal',
    callTitle: "Mike's proposal",
    call: [clip('VO-4-1-mike', 'mike'), clip('VO-4-1-tom', 'tom')],
    transcript: [
      ['Mike', "Here's a thought. To save time, why don't we skip the second round of testing in Milan and go straight to launch? We did it in Dallas, no problem."],
      ['Tom', 'Interesting. Any thoughts?'],
    ],
    prompt: 'You know that skipping the retest caused billing problems last time. What do you say?',
    choices: {
      A: '"I see why that\'s attractive, Mike. My concern is Milan\'s billing. Last year we skipped a retest, and some customers were charged twice. It took two weeks to fix. Could we do a short retest, just for billing?"',
      B: '(After a pause) "OK… if everyone agrees, I think it\'s fine. We can go straight to launch."',
      C: '"No, that\'s a bad idea, Mike. It won\'t work in Milan. We can\'t skip the retest."',
    },
    out: {
      A: { kind: 'call', clips: [clip('VO-4-2-laura-A', 'laura'), clip('VO-4-3A-mike', 'mike'), clip('VO-4-3A-tom', 'tom'), clip('VO-4-3A-anna', 'anna')], delta: [15, 20, 20],
        heading: 'Risk caught, relationship kept.', body: "You agreed with the goal, gave a concrete reason and offered an alternative. Softeners like 'my concern is' and 'could we' are right here, because this is an opinion, not a fact.",
        phrases: ["I see why that's attractive, but…", 'My concern is…', 'Could we… instead?'] },
      B: { kind: 'chat', clips: [clip('VO-4-2-laura-B', 'laura'), clip('VO-4-3B-tom', 'tom')], delta: [0, -5, -25],
        momentTranscript: [['Laura (you)', '"…Okay… if everyone agrees, I think it\'s fine. We can go straight to launch."'], ['Tom', '"Great, then we skip the retest."']],
        momentCallout: 'Silence counts as a yes. See what happens next.',
        divider: 'Two weeks later', messages: [['Tom Reid · 09:14', 'tom', 'Some Milan customers have been charged twice since launch. Laura, did we know about this risk?']],
        heading: 'Silence counted as a yes.', body: 'On calls, not objecting means agreeing. You knew the risk; the team needed to hear it.',
        phrases: ['Can I just add one concern before we decide?'] },
      C: { kind: 'call', clips: [clip('VO-4-2-laura-C', 'laura'), clip('VO-4-3C-mike', 'mike'), clip('VO-4-3C-laura', 'laura'), clip('VO-4-3C-tom', 'tom')], delta: [5, -15, -5],
        heading: 'Right point, wrong register.', body: "You were correct, but 'bad idea' with no reason put Mike on the defensive. With senior colleagues, cushion first, then give the reason.",
        phrases: ["I see why you'd suggest that, but…"] },
    },
  },
  {
    scene: 'Scene 5 · Wrap-up',
    callTitle: 'Tom closes the call',
    call: [clip('VO-5-1-callum', 'callum'), clip('VO-5-1-tom', 'tom')],
    transcript: [
      ['Callum', "Before we finish: I'm updating the client this afternoon, so I'll go with whatever we've agreed today."],
      ['Tom', "Perfect. We're almost out of time. Thanks, everyone. I think we're clear on next steps. Speak next week!"],
    ],
    prompt: 'Are your actions clear? What do you do?',
    choices: {
      A: '"Before we go, Tom, can I confirm my actions? I\'ll send Priya the test cases within the hour, and plan the billing retest by Thursday. And you\'re chasing IT today. Right?"',
      B: '"Thanks, everyone. I have a couple of questions, but it\'s fine, I\'ll email them later. Speak next week!"',
      C: '"OK, great, thanks, everyone. Bye!" (select Leave)',
    },
    out: {
      A: { kind: 'call', clips: [clip('VO-5-2-laura-A-full', 'laura'), clip('VO-5-3A-tom', 'tom')], delta: [15, 10, 10],
        heading: 'Clear finish.', body: "You summarised your actions, named the deadlines and checked Tom's action too. Thirty seconds now saves a week of confusion.",
        phrases: ['Can I quickly confirm my actions?', "So I'll… by…, and you'll… Is that right?"] },
      B: { kind: 'chat', clips: [clip('VO-5-2-laura-B', 'laura')], delta: [-5, 0, -10],
        momentTranscript: [['Laura (you)', "Thanks, everyone. I have a couple of questions, but it's fine, I'll email them later. Speak next week!"]],
        momentCallout: 'Your questions went to email. See what happens next.',
        divider: 'Next day', messages: [['Tom Reid · 08:47', 'tom', 'Sorry, Laura, only just saw your email. Who was chasing IT? I thought you were.']],
        heading: 'Too late to be easy.', body: 'After the call, your email joins a busy inbox and answers take days. Confirm while everyone is still listening.',
        phrases: ['Before we go, can I check one thing?'] },
      C: { kind: 'chat', clips: [clip('VO-5-2-laura-C', 'laura')], delta: [-15, -10, -20],
        momentTranscript: [['Laura (you)', 'Okay, great, thanks, everyone. Bye!']],
        momentCallout: 'You left without checking. See what happens next.',
        divider: 'Two days later', messages: [
          ['Priya Nair · 09:02', 'priya', 'Still waiting for the test cases.'],
          ['Callum Fraser · 10:15', 'callum', "The client is asking me for Milan's dates. Does anyone have them?"],
          ['Tom Reid · 11:30', 'tom', "IT says nobody asked them for Milan's access."],
        ],
        heading: 'Everyone left with a different plan.', body: "The chair said 'we're clear', but nobody checked. On international calls, the person who confirms is often the one who saves the deadline.",
        phrases: ['Can I quickly confirm my actions?'] },
    },
  },
]

export const OUTCOMES = {
  clear: { eyebrow: 'ONE WEEK LATER', heading: 'Clear call', sub: 'You kept the team informed and the project on track.', meta: 'Tom Reid  ·  Tue 10:42', msg: 'Great call, Laura. IT access arrived Wednesday and testing is back on track. Thanks for flagging it early.', badge: 'Mastery reached', label: 'CLEAR CALL' },
  mixed: { eyebrow: 'ONE WEEK LATER', heading: 'Mixed call', sub: "The call moved forward, but some points weren't clear.", meta: 'Tom Reid  ·  Tue 16:05', msg: "Thanks, Laura. Can we meet Thursday to go through Milan's timeline again?", badge: 'Keep practising', label: 'MIXED CALL' },
  rough: { eyebrow: 'TWO WEEKS LATER', heading: 'Rough call', sub: 'The call ended, but the risks stayed hidden.', meta: 'Tom Reid  ·  Mon 09:12', msg: 'The client says some customers were charged twice after launch. Can we talk?', badge: 'Keep practising', label: 'ROUGH CALL' },
}
