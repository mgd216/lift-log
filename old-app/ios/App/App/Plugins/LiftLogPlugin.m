#import <Foundation/Foundation.h>
#import <Capacitor/Capacitor.h>

CAP_PLUGIN(LiftLogPlugin, "LiftLogPlugin",
    CAP_PLUGIN_METHOD(requestHealthPermissions, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(saveWorkoutToHealthKit, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(getLatestWatchWorkout, CAPPluginReturnPromise);
)
