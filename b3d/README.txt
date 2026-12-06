Blender 렌더 스크립트 (Blender 5.x / pip install bpy pillow numpy)

  python map.py            맵1 배경 렌더 -> out/map1.png  (JPG 로 변환해 assets/img/map1.jpg 로 사용)
  python map.py preview    저해상도 미리보기
  python turret.py all     포탑 8종 32방향 스프라이트 시트 -> out/tw_*.png (assets/img 로 복사)
  python turret.py mg      특정 포탑만
  python enemy.py all      적 유닛(병사·트럭·전차·중전차·보스) 스프라이트 시트 -> out/en_*.png

layout.py 의 길/건물/바위/나무 좌표를 바꾸면 maps/map1.php 의 값도 같이 맞춰야 합니다.
