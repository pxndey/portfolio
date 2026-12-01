# portfolio-frontend

To install dependencies:

```bash
bun install
```

To start a development server:

```bash
bun dev
```

To run for production:

```bash
bun run build
bun start
```

`bun start` serves the prebuilt `dist/` directory (it does not re-bundle
routes at runtime), so always run the build after changing frontend code.

This project was created using `bun init` in bun v1.2.11. [Bun](https://bun.sh) is a fast all-in-one JavaScript runtime.
