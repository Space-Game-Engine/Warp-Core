import {Module} from '@nestjs/common';

import {BuildingQueueModule} from '@warp-core/user/queue/building-queue/building-queue.module';
import {AllQueuesResolverService} from '@warp-core/user/queue/queue-resolver/all-queues-resolver.service';
import {ResearchQueueModule} from '@warp-core/user/queue/research-queue/research-queue.module';
import {UnitQueueModule} from '@warp-core/user/queue/unit-queue/unit-queue.module';

@Module({
	providers: [AllQueuesResolverService],
	imports: [BuildingQueueModule, ResearchQueueModule, UnitQueueModule],
	exports: [AllQueuesResolverService],
})
export class QueueResolverModule {}
