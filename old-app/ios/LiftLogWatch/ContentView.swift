import SwiftUI

struct ContentView: View {
    @StateObject private var connector = WatchConnector()
    
    var body: some View {
        VStack {
            if connector.isWorkingOut {
                Text("Workout Active")
                    .font(.headline)
                    .foregroundColor(.green)
                
                Text(connector.workoutDuration)
                    .font(.system(size: 36, weight: .bold, design: .rounded))
                
                Button(action: {
                    connector.endWorkout()
                }) {
                    Text("End Workout")
                        .foregroundColor(.red)
                }
            } else {
                Button(action: {
                    connector.startWorkout()
                }) {
                    Text("Start Workout")
                        .foregroundColor(.green)
                }
            }
        }
        .padding()
    }
}
