import { world, system } from "@minecraft/server";

const TICKS_PER_DAY = 24000;

export class WorldDay {
    // 当天已流逝的时刻（0~23999），0 为日出，13000 日落，18000 午夜
    static get timeOfDay() {
        return world.getTimeOfDay() ?? 0;
    }

    static get day() {
        return world.getDay() ?? 0;
    }

    // 从第 0 周开始，每 7 天算一周
    static get week() {
        return Math.floor(WorldDay.day / 7);
    }

    static getCurrentWeek() {
        return WorldDay.week;
    }

    static get dayOfWeek() {
        return WorldDay.day % 7;
    }

    static isWeekend() {
        const dayOfWeek = WorldDay.dayOfWeek;
        return dayOfWeek === 0 || dayOfWeek === 6;
    }

    // 左闭右开，支持跨午夜区间（如 [22000, 2000)）
    static isBetween(start, end) {
        const t = WorldDay.timeOfDay;
        return start <= end ? (t >= start && t < end) : (t >= start || t < end);
    }

    static ticksUntil(target) {
        const diff = target - WorldDay.timeOfDay;
        return diff > 0 ? diff : diff + TICKS_PER_DAY;
    }

    // 每天时间越过 target 时刻时触发一次回调，返回取消函数。
    // 用 runTimeout 分段睡向目标时刻，不常驻轮询；单次最多睡 maxSleep 刻。
    // 用「上次看到的时刻 → 本次时刻」是否跨过 target 判断，而不是要求正好踩在 target 上：
    // 睡觉跳过夜晚、/time set 或加速时间把时间直接拨过 target 时也能补触发，不会漏掉整晚。
    static scheduleDaily(target, callback, maxSleep = 500) {
        let cancelled = false;
        let handle;
        let prev = null;
        const arm = () => {
            if (cancelled) return;
            prev = WorldDay.timeOfDay;
            const wait = Math.min(WorldDay.ticksUntil(target), maxSleep);
            handle = system.runTimeout(() => {
                if (cancelled) return;
                const now = WorldDay.timeOfDay;
                const crossed = prev < target && now > prev && now >= target;
                arm();
                if (crossed) callback();
            }, Number.isFinite(wait) && wait > 0 ? wait : maxSleep);
        };
        system.run(arm);
        return () => {
            cancelled = true;
            if (handle !== undefined) system.clearRun(handle);
        };
    }
}
