import Foundation
import WatchConnectivity
import HealthKit

class WatchConnector: NSObject, ObservableObject, WCSessionDelegate {
    @Published var isWorkingOut = false
    @Published var workoutDuration = "00:00"
    
    let healthStore = HKHealthStore()
    var session: HKWorkoutSession?
    var builder: HKLiveWorkoutBuilder?
    var timer: Timer?
    var startTime: Date?
    
    override init() {
        super.init()
        if WCSession.isSupported() {
            let wcSession = WCSession.default
            wcSession.delegate = self
            wcSession.activate()
        }
    }
    
    func startWorkout() {
        let configuration = HKWorkoutConfiguration()
        configuration.activityType = .traditionalStrengthTraining
        configuration.locationType = .indoor
        
        do {
            session = try HKWorkoutSession(healthStore: healthStore, configuration: configuration)
            builder = session?.associatedWorkoutBuilder()
            
            builder?.dataSource = HKLiveWorkoutDataSource(healthStore: healthStore, workoutConfiguration: configuration)
            
            session?.startActivity(with: Date())
            builder?.beginCollection(withStart: Date()) { success, error in
                DispatchQueue.main.async {
                    self.isWorkingOut = true
                    self.startTime = Date()
                    self.startTimer()
                }
            }
        } catch {
            print("Failed to start workout: \(error)")
        }
    }
    
    func endWorkout() {
        session?.end()
        builder?.endCollection(withEnd: Date()) { success, error in
            self.builder?.finishWorkout { workout, error in
                DispatchQueue.main.async {
                    self.isWorkingOut = false
                    self.stopTimer()
                    self.sendWorkoutToPhone()
                }
            }
        }
    }
    
    private func sendWorkoutToPhone() {
        guard WCSession.default.isReachable else { return }
        
        let payload: [String: Any] = [
            "startTime": startTime?.ISO8601Format() ?? "",
            "endTime": Date().ISO8601Format()
        ]
        
        WCSession.default.transferUserInfo(payload)
    }
    
    private func startTimer() {
        timer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { _ in
            guard let start = self.startTime else { return }
            let diff = Int(Date().timeIntervalSince(start))
            let minutes = diff / 60
            let seconds = diff % 60
            self.workoutDuration = String(format: "%02d:%02d", minutes, seconds)
        }
    }
    
    private func stopTimer() {
        timer?.invalidate()
        timer = nil
    }
    
    // MARK: - WCSessionDelegate
    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {}
}
