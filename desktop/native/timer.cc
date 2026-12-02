// Mandarinni core: a drift-free pomodoro state machine on a monotonic clock.
#include <napi.h>
#include <chrono>
#include <algorithm>

namespace {
using Clock = std::chrono::steady_clock;
using ms = std::chrono::milliseconds;

enum Phase { Focus = 0, ShortBreak = 1, LongBreak = 2 };

struct Core {
  int64_t dur[3] = {25 * 60000, 5 * 60000, 15 * 60000};
  Phase phase = Focus;
  bool running = false, changed = false;
  int64_t remaining = 25 * 60000;
  Clock::time_point deadline;
  int cycle = 0;       // focus sessions finished in the current set of four
  int completed = 0;   // focus sessions finished in total
} core;

int64_t now_left() {
  return std::max<int64_t>(0, std::chrono::duration_cast<ms>(core.deadline - Clock::now()).count());
}

void enter(Phase p) {
  core.phase = p;
  core.remaining = core.dur[p];
  core.running = false;
  core.changed = true;
}

void advance() {
  if (core.phase == Focus) {
    core.completed++;
    core.cycle = (core.cycle + 1) % 4;
    enter(core.cycle == 0 ? LongBreak : ShortBreak);
  } else {
    enter(Focus);
  }
}

void update() {
  if (core.running && now_left() == 0) advance();
}

Napi::Value Configure(const Napi::CallbackInfo& i) {
  for (int k = 0; k < 3 && k < (int)i.Length(); k++)
    core.dur[k] = std::clamp<int64_t>((int64_t)i[k].As<Napi::Number>().DoubleValue(), 1, 180) * 60000;
  if (!core.running) core.remaining = core.dur[core.phase];
  return i.Env().Undefined();
}

Napi::Value Start(const Napi::CallbackInfo& i) {
  if (!core.running) {
    core.deadline = Clock::now() + ms(core.remaining);
    core.running = true;
  }
  return i.Env().Undefined();
}

Napi::Value Pause(const Napi::CallbackInfo& i) {
  if (core.running) {
    core.remaining = now_left();
    core.running = false;
  }
  return i.Env().Undefined();
}

Napi::Value Reset(const Napi::CallbackInfo& i) {
  core.remaining = core.dur[core.phase];
  core.running = false;
  return i.Env().Undefined();
}

Napi::Value Skip(const Napi::CallbackInfo& i) {
  advance();
  return i.Env().Undefined();
}

Napi::Value SetPhase(const Napi::CallbackInfo& i) {
  int p = std::clamp(i[0].As<Napi::Number>().Int32Value(), 0, 2);
  enter((Phase)p);
  return i.Env().Undefined();
}

Napi::Value GetState(const Napi::CallbackInfo& i) {
  update();
  auto o = Napi::Object::New(i.Env());
  o.Set("phase", (int)core.phase);
  o.Set("remaining", (double)(core.running ? now_left() : core.remaining));
  o.Set("total", (double)core.dur[core.phase]);
  o.Set("running", core.running);
  o.Set("cycle", core.cycle);
  o.Set("completed", core.completed);
  o.Set("changed", core.changed);
  core.changed = false;
  return o;
}

Napi::Object Init(Napi::Env env, Napi::Object exports) {
  exports.Set("configure", Napi::Function::New(env, Configure));
  exports.Set("start", Napi::Function::New(env, Start));
  exports.Set("pause", Napi::Function::New(env, Pause));
  exports.Set("reset", Napi::Function::New(env, Reset));
  exports.Set("skip", Napi::Function::New(env, Skip));
  exports.Set("setPhase", Napi::Function::New(env, SetPhase));
  exports.Set("getState", Napi::Function::New(env, GetState));
  return exports;
}
}  // namespace

NODE_API_MODULE(mandarinni, Init)
