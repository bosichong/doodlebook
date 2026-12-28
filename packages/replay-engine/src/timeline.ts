import type { DrawingEvent, Recording } from "@doodlebook/data-model";

// 两次相邻事件之间超过这个间隔的部分视为绘画时的停顿，不进入回放时间轴。
export const MAX_REPLAY_EVENT_GAP_MS = 50;

const retimeEvent = (event: DrawingEvent, time: number): DrawingEvent => {
  switch (event.type) {
    case "stroke_start":
      return { ...event, time, point: { ...event.point, time } };
    case "stroke_points":
      return {
        ...event,
        time,
        points: event.points.map((point) => ({ ...point, time })),
      };
    default:
      return { ...event, time };
  }
};

export const normalizeRecordingTimeline = (recording: Recording): Recording => {
  const eventTimes: number[] = [];
  let originalTime = recording.events[0]?.time ?? 0;
  let playbackTime = 0;

  const events = recording.events.map((event, index) => {
    if (index > 0) {
      playbackTime += Math.min(
        MAX_REPLAY_EVENT_GAP_MS,
        Math.max(0, event.time - originalTime),
      );
    }
    originalTime = event.time;
    eventTimes.push(playbackTime);
    return retimeEvent(event, playbackTime);
  });

  const duration = playbackTime;
  const snapshots = recording.snapshots.map((snapshot) => ({
    ...snapshot,
    time:
      snapshot.eventIndex <= 0
        ? 0
        : (eventTimes[
            Math.min(snapshot.eventIndex - 1, eventTimes.length - 1)
          ] ?? duration),
  }));

  return { ...recording, duration, events, snapshots };
};
