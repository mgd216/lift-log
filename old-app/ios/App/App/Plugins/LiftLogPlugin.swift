import Foundation
import Capacitor
import HealthKit
import WatchConnectivity

@objc(LiftLogPlugin)
public class LiftLogPlugin: CAPPlugin, WCSessionDelegate {
    let healthStore = HKHealthStore()
    var latestPayload: [String: Any]?

    public override func load() {
        if WCSession.isSupported() {
            let session = WCSession.default
            session.delegate = self
            session.activate()
        }
    }

    @objc func requestHealthPermissions(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.reject("HealthKit is not available on this device.")
            return
        }

        let typesToShare: Set = [
            HKObjectType.workoutType(),
            HKObjectType.quantityType(forIdentifier: .activeEnergyBurned)!,
            HKObjectType.quantityType(forIdentifier: .heartRate)!
        ]

        let typesToRead: Set = [
            HKObjectType.workoutType()
        ]

        healthStore.requestAuthorization(toShare: typesToShare, read: typesToRead) { success, error in
            if success {
                call.resolve(["granted": true])
            } else {
                call.reject("HealthKit permission denied.", error?.localizedDescription)
            }
        }
    }

    @objc func saveWorkoutToHealthKit(_ call: CAPPluginCall) {
        // Parse workout details from Vue app (duration, calories)
        guard let startTimeString = call.getString("startTime"),
              let endTimeString = call.getString("endTime") else {
            call.reject("Missing start or end time")
            return
        }

        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        
        guard let startTime = formatter.date(from: startTimeString) ?? ISO8601DateFormatter().date(from: startTimeString),
              let endTime = formatter.date(from: endTimeString) ?? ISO8601DateFormatter().date(from: endTimeString) else {
            call.reject("Invalid date format")
            return
        }

        let configuration = HKWorkoutConfiguration()
        configuration.activityType = .traditionalStrengthTraining
        configuration.locationType = .indoor

        let builder = HKWorkoutBuilder(healthStore: healthStore, configuration: configuration, device: .local())
        
        builder.beginCollection(withStart: startTime) { success, error in
            guard success else {
                call.reject("Failed to begin collection: \(error?.localizedDescription ?? "")")
                return
            }

            builder.endCollection(withEnd: endTime) { success, error in
                builder.finishWorkout { workout, error in
                    if let workout = workout {
                        call.resolve(["success": true, "workoutId": workout.uuid.uuidString])
                    } else {
                        call.reject("Failed to finish workout: \(error?.localizedDescription ?? "")")
                    }
                }
            }
        }
    }

    @objc func getLatestWatchWorkout(_ call: CAPPluginCall) {
        if let payload = latestPayload {
            call.resolve(payload)
            latestPayload = nil // Clear after reading
        } else {
            call.resolve([:])
        }
    }

    // MARK: - WCSessionDelegate
    public func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {}
    
    public func sessionDidBecomeInactive(_ session: WCSession) {}
    
    public func sessionDidDeactivate(_ session: WCSession) {
        session.activate()
    }
    
    public func session(_ session: WCSession, didReceiveUserInfo userInfo: [String : Any] = [:]) {
        latestPayload = userInfo
        self.notifyListeners("watchWorkoutReceived", data: userInfo)
    }
}
