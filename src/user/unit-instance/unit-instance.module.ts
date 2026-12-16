import {Module} from '@nestjs/common';

import {AuthModule} from '@warp-core/auth';
import {SumCapabilitiesModule} from '@warp-core/core/utils/capabilities/sum-capabilities.module';
import {DatabaseModule} from '@warp-core/database/database.module';
import {UnitInstanceQuerySubscriber} from '@warp-core/user/unit-instance/exchange/subscriber/unit-instance-query.subscriber';
import {ChangeUnitNameValidator} from '@warp-core/user/unit-instance/input/validator/change-unit-name.validator';
import {CalculateUnitInstanceCapabilitiesService} from '@warp-core/user/unit-instance/service/calculate-unit-instance-capabilities.service';
import {ChangeUnitNameService} from '@warp-core/user/unit-instance/service/change-unit-name.service';
import {UnitBlueprintPlayerService} from '@warp-core/user/unit-instance/service/unit-blueprint-player.service';
import {UnitInstanceService} from '@warp-core/user/unit-instance/service/unit-instance.service';
import {UnitInstanceResolver} from '@warp-core/user/unit-instance/unit-instance.resolver';

@Module({
	providers: [
		UnitBlueprintPlayerService,
		UnitInstanceService,
		CalculateUnitInstanceCapabilitiesService,
		ChangeUnitNameService,
		ChangeUnitNameValidator,
		UnitInstanceResolver,
		UnitInstanceQuerySubscriber,
	],
	imports: [DatabaseModule, AuthModule, SumCapabilitiesModule],
})
export class UnitInstanceModule {}
