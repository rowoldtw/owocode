// owo: trackpad haptics for OwO Code. Electron has no haptics API and NSHapticFeedbackManager only
// plays for the frontmost app's own process, so this small helper drives the Force Touch
// trackpad's actuator through the private MultitouchSupport framework (the approach HapticKey
// uses). It reads one line per tick from stdin ("tick" or an actuation id) and answers "ok" or
// "err <code>" per line, so the app can tell whether a tick played.
import Foundation
import IOKit

typealias CreateFromDeviceID = @convention(c) (UInt64) -> Unmanaged<CFTypeRef>?
typealias Open = @convention(c) (CFTypeRef) -> Int32
typealias Actuate = @convention(c) (CFTypeRef, Int32, UInt32, Float, Float) -> Int32

// Actuation patterns (as HapticKey names them): 3 weak, 4 medium, 6 strong.
let defaultActuation: Int32 = 3

func multitouchDeviceIDs() -> [UInt64] {
  var iterator: io_iterator_t = 0
  guard IOServiceGetMatchingServices(kIOMainPortDefault, IOServiceMatching("AppleMultitouchDevice"), &iterator) == KERN_SUCCESS else {
    return []
  }
  defer { IOObjectRelease(iterator) }
  var ids: [UInt64] = []
  var service = IOIteratorNext(iterator)
  while service != 0 {
    if let value = IORegistryEntryCreateCFProperty(service, "Multitouch ID" as CFString, kCFAllocatorDefault, 0)?
      .takeRetainedValue() as? NSNumber
    {
      ids.append(value.uint64Value)
    }
    IOObjectRelease(service)
    service = IOIteratorNext(iterator)
  }
  return ids
}

guard let framework = dlopen("/System/Library/PrivateFrameworks/MultitouchSupport.framework/MultitouchSupport", RTLD_NOW),
  let createSymbol = dlsym(framework, "MTActuatorCreateFromDeviceID"),
  let openSymbol = dlsym(framework, "MTActuatorOpen"),
  let actuateSymbol = dlsym(framework, "MTActuatorActuate")
else {
  print("err unavailable")
  exit(1)
}
let createActuator = unsafeBitCast(createSymbol, to: CreateFromDeviceID.self)
let openActuator = unsafeBitCast(openSymbol, to: Open.self)
let actuate = unsafeBitCast(actuateSymbol, to: Actuate.self)

// Every trackpad that has an actuator (built-in and Magic Trackpad); ticks play on all of them.
var actuators: [CFTypeRef] = []
for id in multitouchDeviceIDs() {
  guard let actuator = createActuator(id)?.takeRetainedValue() else { continue }
  if openActuator(actuator) == 0 { actuators.append(actuator) }
}
print(actuators.isEmpty ? "err no-actuator" : "ready \(actuators.count)")
fflush(stdout)

while let line = readLine() {
  let actuation = Int32(line.trimmingCharacters(in: .whitespaces)) ?? defaultActuation
  var failure: Int32 = 0
  for actuator in actuators {
    let result = actuate(actuator, actuation, 0, 0, 0)
    if result != 0 { failure = result }
  }
  print(actuators.isEmpty ? "err no-actuator" : failure == 0 ? "ok" : "err \(failure)")
  fflush(stdout)
}
