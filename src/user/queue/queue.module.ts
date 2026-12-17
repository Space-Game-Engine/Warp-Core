import {MiddlewareConsumer, Module, NestModule} from '@nestjs/common';

import {AuthModule} from '@warp-core/auth';
import {BuildingQueueModule} from '@warp-core/user/queue/building-queue/building-queue.module';
import {QueueConsumerMiddleware} from '@warp-core/user/queue/queue-consumer.middleware';
import {QueueResolverModule} from '@warp-core/user/queue/queue-resolver/queue-resolver.module';
import {ResearchQueueModule} from '@warp-core/user/queue/research-queue/research-queue.module';
import {UnitQueueModule} from '@warp-core/user/queue/unit-queue/unit-queue.module';

@Module({
	providers: [QueueConsumerMiddleware],
	imports: [
		AuthModule,
		BuildingQueueModule,
		ResearchQueueModule,
		UnitQueueModule,
		QueueResolverModule,
	],
})
export class QueueModule implements NestModule {
	public configure(consumer: MiddlewareConsumer): void {
		consumer.apply(QueueConsumerMiddleware).forRoutes('graphql');
	}
}
