# Test recordings for the voice check

Synthetic speech only: no person's voice is in this folder.

Made with RHVoice (https://github.com/RHVoice/RHVoice) and its Russian voices Anna, Elena,
Irina and Aleksandr, which are published under LGPL 2.1 or later, then compressed with Opus.
`noise.ogg` is generated noise. `../speak_samples.json` says which sentence each file is
played against, what is said in it, and what is wrong on purpose.

A synthetic voice says exactly what is typed, so these files show whether the voice check
writes down a planted mistake or "repairs" it. They say nothing about how well it hears a
real learner's accent.
