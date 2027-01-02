-- Add more ready-to-send worship cues under each existing Live Cues category.
-- Safe to apply more than once: system cue names are uniquely indexed.

insert into public.worship_cue_templates
  (name, message, category, priority, default_target_type, expiration_seconds, is_system_template)
values
  -- Entries
  ('Keys In', 'Keys, come in now and support the song.', 'entry', 'normal', 'everyone', 45, true),
  ('Vocals In Together', 'All vocalists, enter together on the next line.', 'entry', 'important', 'everyone', 120, true),
  ('Percussion In', 'Percussion, join in now and keep it light.', 'entry', 'normal', 'everyone', 45, true),
  ('Band In Softly', 'Everyone, enter softly and leave room for the lead.', 'entry', 'normal', 'everyone', 45, true),

  -- Dynamics
  ('Half Time', 'Move to a half-time feel and keep the pulse steady.', 'dynamics', 'important', 'everyone', 120, true),
  ('Open Up', 'Open up the sound and let the chorus lift.', 'dynamics', 'important', 'everyone', 120, true),
  ('Strip Back', 'Pull back to a simple arrangement and leave space.', 'dynamics', 'normal', 'everyone', 45, true),
  ('Build to Peak', 'Build gradually toward a strong peak together.', 'dynamics', 'important', 'everyone', 120, true),

  -- Song structure
  ('Go to Pre-Chorus', 'Move into the pre-chorus on the next line.', 'structure', 'normal', 'everyone', 45, true),
  ('Repeat the Tag', 'Repeat the tag and follow the leader for the next move.', 'structure', 'important', 'everyone', 120, true),
  ('Go to Instrumental', 'Move into the instrumental section.', 'structure', 'normal', 'everyone', 45, true),
  ('Verse 2', 'Move to verse two on the next line.', 'structure', 'normal', 'everyone', 45, true),

  -- Transitions
  ('Keep Playing Under Prayer', 'Keep a gentle musical bed under the prayer.', 'transition', 'normal', 'everyone', 45, true),
  ('Pad Only Transition', 'Move to pads only and hold the atmosphere.', 'transition', 'important', 'everyone', 120, true),
  ('Count In Next Song', 'Prepare and watch the leader for the next song count-in.', 'transition', 'important', 'everyone', 120, true),
  ('Hold Under Speaking', 'Keep the accompaniment soft while someone speaks.', 'transition', 'normal', 'everyone', 45, true),

  -- Endings
  ('End on Leader Cue', 'Watch the leader and end together on their cue.', 'ending', 'important', 'everyone', 120, true),
  ('Sustain Last Chord', 'Sustain the final chord and wait for the leader.', 'ending', 'important', 'everyone', 120, true),
  ('Cut Together', 'Cut together cleanly on the leader’s cue.', 'ending', 'critical', 'everyone', null, true),
  ('Fade Out', 'Begin a gentle fade and finish together.', 'ending', 'normal', 'everyone', 45, true),

  -- Special
  ('Prayer Moment', 'Hold a quiet atmosphere and follow the leader.', 'special', 'normal', 'everyone', 45, true),
  ('Speaking Moment', 'Stay quiet and be ready to follow the next direction.', 'special', 'normal', 'everyone', 45, true),
  ('Resume Together', 'Get ready to resume together on the leader’s cue.', 'special', 'important', 'everyone', 120, true),
  ('Pause Instruments', 'Pause playing now and wait for the leader.', 'special', 'critical', 'everyone', null, true)
on conflict do nothing;
