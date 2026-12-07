package org.example.myproject;

import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.example.myproject.gis.service.SpatialLocationExportService;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class MyprojectApplication {

    private Logger logger = LogManager.getLogger(MyprojectApplication.class);

    public static void main(String[] args) {
        SpringApplication.run(MyprojectApplication.class, args);

    }

//    @Bean
//    public ApplicationRunner spatialInitializer(SpatialLocationExportService locations) {
//        return args -> {
//            var status = locations.syncLocations();
//
//            logger.info("Spatial Engine initialized: {}", status);
//        };
//    }

}
