package org.example.myproject.gis.service;

import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.annotation.Schedules;
import org.springframework.security.core.parameters.P;
import org.springframework.stereotype.Component;

@Component
public class SpatialLocationSyncJob {

    private static Logger logger = LogManager.getLogger(SpatialLocationSyncJob.class);

    private SpatialLocationExportService spatialLocationExportService;

    public SpatialLocationSyncJob(SpatialLocationExportService spatialLocationExportService) {
        this.spatialLocationExportService = spatialLocationExportService;
    }

    @Scheduled(
            initialDelayString = "${gis.spatial-sync.initial-delay-ms:1000}")
//            fixedDelayString = "${gis.spatial-sync.delay-ms:60000}"
    public void sync() {
        try {
            var status = spatialLocationExportService.syncLocations();
            logger.info("Spatial index synchronized. dataVersion={}, locationCount={}",
                    status.dataVersion(), status.locationCount());
        } catch (RuntimeException exception) {
            logger.warn(
                    "Spatial index synchronization failed. Retrying on the next scheduled run.",
                    exception);
        }
    }

}
