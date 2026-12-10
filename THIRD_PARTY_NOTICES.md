# Third-party notices

## Disintegrate

`src/lib/components/IntroSplash.svelte` adapts the particle motion (sine sway, rise, shrink,
ease-in-out fade) of the `Particle` class from
[ZachSaucier/Disintegrate](https://github.com/ZachSaucier/Disintegrate).
The code was rewritten for Svelte 5 and draws an SVG t-shirt straight onto a canvas
instead of using html2canvas.

```
MIT License

Copyright (c) 2018 Zach Saucier

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## View Transitions in SvelteKit

The `onNavigate` page transition in `src/routes/+layout.svelte` follows the pattern from the
official SvelteKit documentation and the Svelte blog post
[View transitions](https://svelte.dev/blog/view-transitions) (MIT).
