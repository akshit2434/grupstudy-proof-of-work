# Convex Backend

This folder contains the Convex-backed realtime state for `grupstudy`.

It handles the shared focus room mechanics that make the product feel live:

- guest-first room entry and recovery
- member presence, timer state, and avatar state
- room notes, personal notes, and light chat
- invite flows and room ownership rules
- auth-related backend plumbing

For local development:

```bash
bunx convex dev
```

That will start a development deployment and keep the generated Convex types in sync while you work on the web app or desktop companion.
