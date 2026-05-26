import { httpRouter } from "convex/server";
import { auth } from "./auth";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

auth.addHttpRoutes(http);

http.route({
  path: "/record-focus-session",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    try {
      const body = await req.json();
      await ctx.runMutation(internal.rooms.recordFocusSessionBeacon, {
        roomId: body.roomId,
        memberId: body.memberId,
        mode: body.mode,
        trackingMode: body.trackingMode,
        durationSeconds: body.durationSeconds,
        startedAt: body.startedAt,
        endedAt: body.endedAt,
        interrupted: body.interrupted,
        label: body.label || undefined,
        clientRecordId: body.clientRecordId,
        clientSessionId: body.clientSessionId || undefined,
      });
      return new Response(null, { status: 204 });
    } catch {
      return new Response(null, { status: 400 });
    }
  }),
});

export default http;
