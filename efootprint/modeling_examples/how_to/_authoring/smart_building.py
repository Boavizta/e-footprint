# @planned edge-hardware-guide#smart-building Match the other how-to guides’ direct, practical tone throughout, explaining modeling choices alongside the code that applies them.

# @planned edge-hardware-guide#smart-building Open with the three hardware choices, link the computer builder to Industrial IoT, and provide the smart-building interface link.

# @planned edge-hardware-guide#smart-building Assemble an EdgeDevice with 15 kg CO₂e for its chassis and separate CPU, RAM, SSD and radio components.

# @planned edge-hardware-guide#smart-building Size the CPU at 10 kg CO₂e, 8 W maximum, 2 W idle, two cores and 0.2 base cores.

# @planned edge-hardware-guide#smart-building Size the RAM at 8 kg CO₂e, 3 W maximum, 1 W idle, 4 GB capacity and 1 GB base use.

# @planned edge-hardware-guide#smart-building Use EdgeStorage.ssd with default embodied carbon per capacity, 256 GB capacity and 16 GB base use.

# @planned edge-hardware-guide#smart-building Describe the radio as an EdgeWorkloadComponent with 5 kg CO₂e, 4 W maximum and 1 W idle.

# @planned edge-hardware-guide#smart-building Group the gateway’s CPU, RAM and radio RecurrentEdgeComponentNeeds into the automation RecurrentEdgeDeviceNeed.

# @planned edge-hardware-guide#smart-building Give building automation 1.2/0.3 CPU cores and 0.6/0.2 concurrent radio load in/outside weekday 07:00–19:00 office hours, plus constant 2 GB RAM.

# @planned edge-hardware-guide#smart-building Give event logs a separate RecurrentEdgeDeviceNeed with a constant RecurrentEdgeStorageNeed of 2 MB per hour, reaching about 156 GB including baseline.

# @planned edge-hardware-guide#smart-building Model a thermostat at 3 kg CO₂e, 1.5 W maximum, 0.5 W idle and 0.4/0.1 workload in/outside office hours.

# @planned edge-hardware-guide#smart-building Model the camera at 12 kg CO₂e, 7 W maximum, 4 W idle, 0.5 by day and 1 during 20:00–07:00 infrared operation.

# @planned edge-hardware-guide#smart-building Use EdgeAppliance and RecurrentEdgeWorkload for the appliances, explaining the internal component and need the builders create.

# @planned edge-hardware-guide#smart-building Use ExplainableRecurrentQuantitiesFromWeeklyPattern and ExplainableRecurrentQuantitiesFromConstant for activity and ExplainableHourlyQuantitiesFromFormInputs for deployment starts.

# @planned edge-hardware-guide#smart-building Compose one gateway and six floors per building, with ten thermostats and four cameras per floor.

# @planned edge-hardware-guide#smart-building Deploy 20 buildings annually for two years from 2026-01-01 in Germany on Network.wifi_network, with eight-year service and hardware lifespans.

# @planned edge-hardware-guide#smart-building End baseline construction at the System, with the local functions collected in one EdgeUsageJourney and their deployment in an EdgeUsagePattern.

# @planned edge-hardware-guide#smart-building Print the counts of 40 gateways, 2,400 thermostats and 960 cameras and their manufacturing and use footprints.

# @planned edge-hardware-guide#smart-building Compare the executed phase totals against the prototype in t CO₂e (manufacturing/use): cameras 11.5/143, thermostats 7.2/41 and gateways 3.2/8.7.

# @planned edge-hardware-guide#smart-building Explain why appliance use dominates the roughly 215 t CO₂e total and why the SSD accounts for about 1.8 t of gateway manufacturing.
